from decimal import Decimal
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Student, StudentFeeAssignment, FeeStructure, Payment, PaymentAllocation, AuditLog, User
from ..schemas import PaymentIn
from ..security import require_admin

router = APIRouter(prefix="/api/payments", tags=["Payments"])

@router.post("", status_code=201)
def create_payment(
    data: PaymentIn,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    # Find student using admission number
    student = db.query(Student).filter(
        Student.admission_number == data.admission_number,
        Student.is_active.is_(True)
    ).with_for_update().first()

    if not student:
        raise HTTPException(404, "Active student not found")

    # Check assigned fee structure
    assignment = db.get(
        StudentFeeAssignment,
        student.fee_assignment_id
    ) if student.fee_assignment_id else None

    if not assignment:
        raise HTTPException(409, "Student has no fee structure assigned")

    structure = db.get(FeeStructure, assignment.fee_structure_id)

    if not structure:
        raise HTTPException(409, "Assigned fee structure not found")

    # Get current fee amounts
    current_amounts = {
        x.fee_head: x.amount for x in structure.items
    }

    # Calculate previously paid amounts
    paid = {}

    for head, amount in db.query(
        PaymentAllocation.fee_head,
        PaymentAllocation.amount
    ).join(Payment).filter(
        Payment.student_id == student.id
    ).all():
        paid[head] = paid.get(
            head, Decimal("0.00")
        ) + amount

    # Validate new allocations
    allocations = []
    total = Decimal("0.00")

    for item in data.allocations:

        if item.fee_head not in current_amounts:
            raise HTTPException(
                422,
                f"Unknown fee head: {item.fee_head}"
            )

        due = max(
            Decimal("0.00"),
            current_amounts[item.fee_head]
            - paid.get(item.fee_head, Decimal("0.00"))
        )

        if item.amount > due:
            raise HTTPException(
                422,
                f"{item.fee_head} allocation exceeds current balance ({due})"
            )

        total += item.amount

        allocations.append(
            PaymentAllocation(
                fee_head=item.fee_head,
                amount=item.amount
            )
        )

    if total <= 0:
        raise HTTPException(
            422,
            "Payment amount must be greater than zero"
        )

    # Generate receipt
    receipt = f"SK-{uuid4().hex[:12].upper()}"

    # Create payment
    payment = Payment(
        receipt_number=receipt,
        student_id=student.id,
        payment_date=data.payment_date,
        mode=data.mode,
        reference=data.reference,
        received_by=data.received_by,
        remarks=data.remarks,
        amount=total,
        allocations=allocations
    )

    db.add(payment)
    db.flush()

    # Audit log
    db.add(AuditLog(
        actor_user_id=admin.id,
        action="payment.create",
        entity_type="payment",
        entity_id=str(payment.id),
        details=f"Receipt {receipt}; amount {total}"
    ))

    db.commit()
    db.refresh(payment)

    return {
        "id": payment.id,
        "receipt_number": payment.receipt_number,
        "admission_number": student.admission_number,
        "amount": payment.amount,
        "payment_date": payment.payment_date,
        "mode": payment.mode,
        "allocations": [
            {
                "fee_head": x.fee_head,
                "amount": x.amount
            }
            for x in payment.allocations
        ]
    }

@router.get("/student/{admission_number}")
def payment_history(
    admission_number: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    student = db.query(Student).filter(
        Student.admission_number == admission_number
    ).first()

    if not student:
        raise HTTPException(404, "Student not found")

    payments = db.query(Payment).filter(
        Payment.student_id == student.id
    ).order_by(
        Payment.payment_date.desc(),
        Payment.id.desc()
    ).all()

    return [
        {
            "id": p.id,
            "receipt_number": p.receipt_number,
            "payment_date": p.payment_date,
            "mode": p.mode,
            "reference": p.reference,
            "received_by": p.received_by,
            "remarks": p.remarks,
            "amount": p.amount,
            "allocations": [
                {"fee_head": a.fee_head, "amount": a.amount}
                for a in p.allocations
            ]
        }
        for p in payments
    ]