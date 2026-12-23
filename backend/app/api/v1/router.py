from fastapi import APIRouter

from app.api.v1 import (
    analytics,
    auth,
    bookings,
    chat,
    coupons,
    housekeeping,
    invoices,
    payments,
    reviews,
    rooms,
    support,
)

api_router = APIRouter()

api_router.include_router(auth.auth_router)
api_router.include_router(auth.guests_router)
api_router.include_router(auth.users_router)
api_router.include_router(rooms.router)
api_router.include_router(bookings.router)
api_router.include_router(payments.router)
api_router.include_router(invoices.router)
api_router.include_router(housekeeping.router)
api_router.include_router(coupons.router)
api_router.include_router(reviews.router)
api_router.include_router(support.router)
api_router.include_router(analytics.router)
api_router.include_router(chat.router)
