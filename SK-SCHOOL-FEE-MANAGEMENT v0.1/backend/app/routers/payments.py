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
def create_payment(data: PaymentIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    student = db.query(Student).filter(Student.id == data.student_id).with_for_update().first()
    if not student or not student.is_active: raise HTTPException(404, "Active student not found")
    assignment = db.get(StudentFeeAssignment, student.fee_assignment_id) if student.fee_assignment_id else None
    if not assignment: raise HTTPException(409, "Student has no fee structure assigned")
    structure = db.get(FeeStructure, assignment.fee_structure_id)
    current_amounts = {x.fee_head: x.amount for x in structure.items}
    paid = {}
    for head, amount in db.query(PaymentAllocation.fee_head, PaymentAllocation.amount).join(Payment).filter(Payment.student_id == student.id).all():
        paid[head] = paid.get(head, Decimal("0.00")) + amount
    allocations = []; total = Decimal("0.00")
    for item in data.allocations:
        if item.fee_head not in current_amounts: raise HTTPException(422, f"Unknown fee head: {item.fee_head}")
        due = max(Decimal("0.00"), current_amounts[item.fee_head] - paid.get(item.fee_head, Decimal("0.00")))
        if item.amount > due: raise HTTPException(422, f"{item.fee_head} allocation exceeds current balance ({due})")
        total += item.amount
        allocations.append(PaymentAllocation(fee_head=item.fee_head, amount=item.amount))
    if total <= 0: raise HTTPException(422, "Payment amount must be greater than zero")
    receipt = f"SK-{uuid4().hex[:12].upper()}"
    payment = Payment(receipt_number=receipt, student_id=student.id, payment_date=data.payment_date, mode=data.mode,
                      reference=data.reference, received_by=data.received_by, remarks=data.remarks, amount=total, allocations=allocations)
    db.add(payment); db.flush()
    db.add(AuditLog(actor_user_id=admin.id, action="payment.create", entity_type="payment", entity_id=str(payment.id), details=f"Receipt {receipt}; amount {total}"))
    db.commit(); db.refresh(payment)
    return {"id": payment.id, "receipt_number": payment.receipt_number, "student_id": student.id, "amount": payment.amount,
            "payment_date": payment.payment_date, "mode": payment.mode,
            "allocations": [{"fee_head": x.fee_head, "amount": x.amount} for x in payment.allocations]}

@router.get("/student/{student_id}")
def payment_history(student_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    payments = db.query(Payment).filter_by(student_id=student_id).order_by(Payment.payment_date.desc(), Payment.id.desc()).all()
    return [{"id": p.id, "receipt_number": p.receipt_number, "payment_date": p.payment_date, "mode": p.mode,
             "reference": p.reference, "received_by": p.received_by, "remarks": p.remarks, "amount": p.amount,
             "allocations": [{"fee_head": a.fee_head, "amount": a.amount} for a in p.allocations]} for p in payments]
