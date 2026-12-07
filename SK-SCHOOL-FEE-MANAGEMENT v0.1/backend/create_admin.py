import getpass
from app.database import Base, engine, SessionLocal
from app.models import User
from app.security import hash_password

def main():
    Base.metadata.create_all(bind=engine)
    username = input("Admin username: ").strip()
    password = getpass.getpass("Admin password (minimum 12 characters): ")
    if len(password) < 12: raise SystemExit("Use at least 12 characters.")
    db = SessionLocal()
    try:
        if db.query(User).filter_by(username=username).first(): raise SystemExit("Username already exists.")
        db.add(User(username=username, password_hash=hash_password(password), role="admin")); db.commit()
        print("Admin account created successfully.")
    finally: db.close()

if __name__ == "__main__": main()
