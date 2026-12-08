from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import FeeStructure, FeeItem, Student, StudentFeeAssignment, AuditLog, Payment, PaymentAllocation, User
from ..schemas import FeeStructureIn
from ..security import require_admin, get_current_user, ensure_student_scope

router = APIRouter(prefix="/api", tags=["Class fees"])

def as_dict(s: FeeStructure):
    items = [{"fee_head": x.fee_head, "amount": x.amount} for x in s.items]
    return {"id": s.id, "class_name": s.class_name, "academic_year": s.academic_year, "version": s.version,
            "is_current": s.is_current, "change_note": s.change_note, "items": items,
            "total": sum((x.amount for x in s.items), Decimal("0.00"))}

@router.get("/classes/{class_name}/fees")
def current_fees(class_name: str, academic_year: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = db.query(FeeStructure).filter_by(class_name=class_name, academic_year=academic_year, is_current=True).first()
    if not s: raise HTTPException(404, "No fee structure configured for this class and academic year")
    return as_dict(s)

@router.get("/classes/{class_name}/fees/history")
def fee_history(class_name: str, academic_year: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    versions = db.query(FeeStructure).filter_by(class_name=class_name, academic_year=academic_year).order_by(FeeStructure.version.desc()).all()
    return [as_dict(s) for s in versions]

@router.put("/classes/{class_name}/fees")
def update_class_fees(class_name: str, data: FeeStructureIn, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    # Existing-students policy: publish a new immutable version and reassign every active
    # student in this class + academic year atomically. Old payments are never rewritten.
    heads = [x.fee_head.strip() for x in data.items]
    if any(not x for x in heads) or len(set(heads)) != len(heads):
        raise HTTPException(422, "Fee head names must be non-empty and unique")
    old = db.query(FeeStructure).filter_by(class_name=class_name, academic_year=data.academic_year, is_current=True).with_for_update().first()
    latest = db.query(FeeStructure.version).filter_by(class_name=class_name, academic_year=data.academic_year).order_by(FeeStructure.version.desc()).first()
    version = (latest[0] if latest else 0) + 1
    affected = db.query(Student).filter_by(class_name=class_name, academic_year=data.academic_year, is_active=True).with_for_update().all()
    # Keep historical fee heads visible if payments were already allocated to them.
    # They remain in the new version at zero if the admin omitted them, preserving the audit trail.
    if affected:
        student_ids = [student.id for student in affected]
        historical_heads = db.query(PaymentAllocation.fee_head).join(Payment).filter(Payment.student_id.in_(student_ids)).distinct().all()
        supplied = set(heads)
        for (historical_head,) in historical_heads:
            if historical_head not in supplied:
                data.items.append(type(data.items[0])(fee_head=historical_head, amount=Decimal("0.00")))
                supplied.add(historical_head)
    if old: old.is_current = False
    new = FeeStructure(class_name=class_name, academic_year=data.academic_year, version=version, is_current=True, change_note=data.change_note)
    new.items = [FeeItem(fee_head=x.fee_head.strip(), amount=x.amount) for x in data.items]
    db.add(new); db.flush()
    for student in affected:
        assignment = StudentFeeAssignment(student_id=student.id, fee_structure_id=new.id)
        db.add(assignment); db.flush(); student.fee_assignment_id = assignment.id
    db.add(AuditLog(actor_user_id=admin.id, action="fees.class_update", entity_type="fee_structure", entity_id=str(new.id),
                    details=f"Class {class_name}, year {data.academic_year}, version {version}; reassigned {len(affected)} active students"))
    db.commit(); db.refresh(new)
    return {"message": "Fee structure updated. Existing active students in this class and academic year now use the new fees.",
            "affected_students": len(affected), **as_dict(new)}

@router.get("/students/{admission_number}/fees")
def student_fee_statement(
    admission_number: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    student = db.query(Student).filter(
        Student.admission_number == admission_number
    ).first()

    if not student:
        raise HTTPException(404, "Student not found")

    ensure_student_scope(student, user)

    assignment = db.get(
        StudentFeeAssignment,
        student.fee_assignment_id
    ) if student.fee_assignment_id else None

    if not assignment:
        raise HTTPException(404, "No fee structure assigned")

    structure = db.get(FeeStructure, assignment.fee_structure_id)

    if not structure:
        raise HTTPException(404, "Fee structure not found")

    paid = {}

    rows = db.query(
        PaymentAllocation.fee_head,
        PaymentAllocation.amount
    ).join(Payment).filter(
        Payment.student_id == student.id
    ).all()

    for head, amount in rows:
        paid[head] = paid.get(head, Decimal("0.00")) + amount

    items = [
        {
            "fee_head": item.fee_head,
            "total": item.amount,
            "paid": paid.get(item.fee_head, Decimal("0.00")),
            "balance": max(
                Decimal("0.00"),
                item.amount - paid.get(item.fee_head, Decimal("0.00"))
            )
        }
        for item in structure.items
    ]

    total = sum((x["total"] for x in items), Decimal("0.00"))
    total_paid = sum(paid.values(), Decimal("0.00"))

    return {
        "admission_number": student.admission_number,
        "class_name": student.class_name,
        "academic_year": student.academic_year,
        "fee_version": structure.version,
        "items": items,
        "total": total,
        "paid": total_paid,
        "balance": max(Decimal("0.00"), total - total_paid),
        "credit": max(Decimal("0.00"), total_paid - total)
    }