from datetime import date
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field

class LoginIn(BaseModel):
    username: str
    password: str

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str

class StudentIn(BaseModel):
    admission_number: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=160)
    dob: date | None = None
    academic_year: str = Field(min_length=4, max_length=20)
    class_name: str = Field(min_length=1, max_length=30)
    section: str = Field(min_length=1, max_length=10)
    address: str = ""

class StudentOut(StudentIn):
    id: int
    is_active: bool
    model_config = ConfigDict(from_attributes=True)

class FeeItemIn(BaseModel):
    fee_head: str = Field(min_length=1, max_length=80)
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)

class FeeStructureIn(BaseModel):
    academic_year: str = Field(min_length=4, max_length=20)
    items: list[FeeItemIn] = Field(min_length=1)
    change_note: str = Field(default="", max_length=300)

class PaymentAllocationIn(BaseModel):
    fee_head: str
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)

class PaymentIn(BaseModel):
    admission_number: str
    payment_date: date
    mode: str = Field(min_length=1, max_length=30)
    reference: str = Field(default="", max_length=120)
    received_by: str = Field(min_length=1, max_length=120)
    remarks: str = ""
    allocations: list[PaymentAllocationIn] = Field(min_length=1)
