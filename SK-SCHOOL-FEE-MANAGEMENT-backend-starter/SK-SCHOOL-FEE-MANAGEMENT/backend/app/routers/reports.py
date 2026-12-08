from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Student, Payment, StudentFeeAssignment, FeeStructure, User
from ..security import require_admin

router = APIRouter(prefix="/api/reports", tags=["Reports"])

@router.get("/summary")
def summary(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    students = db.query(Student).filter(Student.is_active.is_(True)).all()
    total_fees = Decimal("0.00")
    for student in students:
        assignment = db.get(StudentFeeAssignment, student.fee_assignment_id) if student.fee_assignment_id else None
        if assignment:
            structure = db.get(FeeStructure, assignment.fee_structure_id)
            total_fees += sum((item.amount for item in structure.items), Decimal("0.00"))
    collected = sum((p.amount for p in db.query(Payment).join(Student).filter(Student.is_active.is_(True)).all()), Decimal("0.00"))
    return {"active_students": len(students), "total_fees": total_fees, "collected": collected,
            "balance": max(Decimal("0.00"), total_fees-collected), "overpayment_credit": max(Decimal("0.00"), collected-total_fees)}
