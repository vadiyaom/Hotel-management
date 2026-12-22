from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class RoomTypeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    base_price: float
    base_price_per_night: float
    max_guests: int
    max_occupancy: int
    amenities: List[str] = []
    image_url: Optional[str] = None
    gallery_images: List[str] = []


class RoomCreate(BaseModel):
    room_number: str = Field(..., min_length=1, max_length=20)
    room_type_id: int
    floor: int = Field(default=1, ge=0)
    price_per_night: float = Field(..., gt=0)
    status: str = Field(default="AVAILABLE")
    image_url: Optional[str] = Field(None, max_length=500)
    notes: Optional[str] = None


class RoomUpdate(BaseModel):
    room_number: Optional[str] = Field(None, min_length=1, max_length=20)
    room_type_id: Optional[int] = None
    floor: Optional[int] = Field(None, ge=0)
    price_per_night: Optional[float] = Field(None, gt=0)
    status: Optional[str] = None
    image_url: Optional[str] = Field(None, max_length=500)
    notes: Optional[str] = None


class RoomStatusUpdate(BaseModel):
    status: str


class RoomResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_number: str
    room_type_id: int
    room_type_name: str
    floor: int
    price_per_night: float
    status: str
    notes: Optional[str] = None
    max_guests: int
    max_occupancy: int
    amenities: List[str] = []
    image_url: Optional[str] = None
    custom_image_url: Optional[str] = None
    has_custom_photo: bool = False
    images: List[str] = []
    description: Optional[str] = None
    average_rating: float = 0.0
    review_count: int = 0
    room_type: RoomTypeResponse
