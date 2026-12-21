
from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel, Field
from pydantic import EmailStr
from typing import Literal
import hmac
from security import hash_password
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from security import verify_password, create_access_token
from fastapi.security import OAuth2PasswordBearer
from security import decode_access_token
from fastapi.middleware.cors import CORSMiddleware
import os

import models
from database import engine, get_db

# Create database tables if they don't exist
models.Base.metadata.create_all(bind=engine)

app = FastAPI(

    title="EventHub API",
    description="Event Management Backend",
    version="1.0.0"
)

# Add CORS middleware
cors_origins = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    payload = decode_access_token(token)

    if payload is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    user_id = payload.get("sub")

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid token payload"
        )

    try:
        user_id = int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid user ID in token"
        )

    user = db.query(models.User).filter(
        models.User.id == user_id
    ).first()

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return user

def require_role(required_role: str):

    def role_checker(
        current_user: models.User = Depends(get_current_user)
    ):

        if current_user.role != required_role:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to perform this action"
            )

        return current_user

    return role_checker



# Pydantic model: validates incoming data
class EventCreate(BaseModel):
    title: str = Field(min_length=3, max_length=100)
    description: str
    venue: str = Field(min_length=2, max_length=100)
    capacity: int = Field(gt=0)


class RegistrationCreate(BaseModel):

    event_id: int = Field(gt=0)


class UserCreate(BaseModel):

    name: str = Field(min_length=2, max_length=100)

    email: EmailStr

    password: str = Field(min_length=8, max_length=128)

    role: Literal["student", "organizer"] = "student"

    organizer_invite_code: str | None = None


# Convert database object into a JSON-friendly dictionary
def format_event(event):
    return {
        "id": event.id,
        "title": event.title,
        "description": event.description,
        "venue": event.venue,
        "capacity": event.capacity
    }


# Create a new event
@app.post("/events", status_code=201)
def create_event(
    event: EventCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(
        require_role("organizer")
    )
):

    new_event = models.Event(
        title=event.title,
        description=event.description,
        venue=event.venue,
        capacity=event.capacity
    )

    db.add(new_event)
    db.commit()
    db.refresh(new_event)

    return {
        "message": "Event created successfully",
        "event": format_event(new_event)
    }


# Get all events
@app.get("/events")
def get_events(db: Session = Depends(get_db)):

    events = db.query(models.Event).all()

    return [format_event(event) for event in events]


# Get one event by ID
@app.get("/events/{event_id}")
def get_event(
    event_id: int,
    db: Session = Depends(get_db)
):

    event = db.query(models.Event).filter(
        models.Event.id == event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    return format_event(event)

# Update an existing event
@app.put("/events/{event_id}")
def update_event(
    event_id: int,
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(
        require_role("organizer")
    )
):

    # Find event in database
    event = db.query(models.Event).filter(
        models.Event.id == event_id
    ).first()

    # Check if event exists
    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    # Update event details
    event.title = event_data.title
    event.description = event_data.description
    event.venue = event_data.venue
    event.capacity = event_data.capacity

    # Save changes
    db.commit()
    db.refresh(event)

    return {
        "message": "Event updated successfully",
        "event": format_event(event)
    }

# Delete an existing event
@app.delete("/events/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(
        require_role("organizer")
    )
):

    # Find event
    event = db.query(models.Event).filter(
        models.Event.id == event_id
    ).first()

    # Check existence
    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    # Delete event
    db.delete(event)

    # Save deletion
    db.commit()

    return {
        "message": "Event deleted successfully"
    }

@app.post("/registrations", status_code=201)
def register_student(
    registration: RegistrationCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(
        require_role("student")
    )
):

    # Step 1: Find event
    event = db.query(models.Event).filter(
        models.Event.id == registration.event_id
    ).first()

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    # Step 2: Check event capacity
    registration_count = db.query(
        models.Registration
    ).filter(
        models.Registration.event_id == event.id
    ).count()

    if registration_count >= event.capacity:
        raise HTTPException(
            status_code=400,
            detail="Event is full"
        )

    # Step 3: Check duplicate registration
    existing_registration = db.query(
        models.Registration
    ).filter(
        models.Registration.event_id == event.id,
        models.Registration.user_id == current_user.id
    ).first()

    if existing_registration:
        raise HTTPException(
            status_code=400,
            detail="Already registered for this event"
        )

    # Step 4: Create registration
    new_registration = models.Registration(
        student_name=current_user.name,
        event_id=event.id,
        user_id=current_user.id
    )

    db.add(new_registration)
    db.commit()
    db.refresh(new_registration)

    return {
        "message": "Registration successful",
        "registration_id": new_registration.id,
        "student_name": current_user.name,
        "event_id": event.id,
        "user_id": current_user.id
    }

@app.get("/registrations")
def get_registrations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role == "organizer":
        registrations = db.query(
            models.Registration
        ).all()

    elif current_user.role == "student":
        registrations = db.query(
            models.Registration
        ).filter(
            models.Registration.user_id == current_user.id
        ).all()

    else:
        raise HTTPException(
            status_code=403,
            detail="Access denied"
        )

    return registrations


@app.delete("/registrations/{registration_id}")
def delete_registration(
    registration_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    registration = db.query(
        models.Registration
    ).filter(
        models.Registration.id == registration_id
    ).first()

    if registration is None:
        raise HTTPException(
            status_code=404,
            detail="Registration not found"
        )

    # Students can cancel only their own registrations
    if current_user.role == "student":
        if registration.user_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="You cannot cancel another student's registration"
            )

    # Only students and organizers are allowed
    elif current_user.role != "organizer":
        raise HTTPException(
            status_code=403,
            detail="Access denied"
        )

    db.delete(registration)
    db.commit()

    return {
        "message": "Registration cancelled successfully",
        "registration_id": registration_id
    }

@app.post("/auth/register", status_code=201)
def register_user(
    user: UserCreate,
    db: Session = Depends(get_db)
):

    if user.role == "organizer":
        configured_code = os.environ.get("ORGANIZER_REGISTRATION_CODE")
        if not configured_code:
            raise HTTPException(
                status_code=503,
                detail="Organizer registration is not configured"
            )
        if not user.organizer_invite_code or not hmac.compare_digest(
            user.organizer_invite_code,
            configured_code
        ):
            raise HTTPException(
                status_code=403,
                detail="Invalid organizer invite code"
            )

    # Step 1: Check whether email already exists
    existing_user = db.query(models.User).filter(
        models.User.email == user.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    # Step 2: Hash password
    hashed_password = hash_password(user.password)

    # Step 3: Create new user
    new_user = models.User(
        name=user.name,
        email=user.email,
        hashed_password=hashed_password,
        role=user.role
    )

    # Step 4: Save user
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Step 5: Return response
    return {
        "message": "User registered successfully",
        "user": {
            "id": new_user.id,
            "name": new_user.name,
            "email": new_user.email,
            "role": new_user.role
        }
    }


@app.post("/auth/login")
def login_user(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):

    # Step 1: Find user by email
    user = db.query(models.User).filter(
        models.User.email == form_data.username
    ).first()

    # Step 2: Verify credentials
    if user is None or not verify_password(
        form_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Step 3: Generate JWT
    access_token = create_access_token(
        user_id=user.id,
        role=user.role
    )

    # Step 4: Return token
    return {
        "access_token": access_token,
        "token_type": "bearer"
    }



@app.get("/auth/me")
def get_my_profile(
    current_user: models.User = Depends(get_current_user)
):
    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "role": current_user.role
    }