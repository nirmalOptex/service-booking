from app.models import Booking
from app.schemas.booking import BookingRead
from app.services import booking_rules, booking_service


def to_booking_read[B: BookingRead](booking: Booking, schema: type[B]) -> B:
    """Serialize a booking and attach the actions available on it, so clients don't
    have to duplicate the state machine."""
    return schema.model_validate(booking).model_copy(
        update={
            "allowed_transitions": booking_rules.allowed_transitions(booking.status),
            "can_cancel": booking_service.customer_can_cancel(booking),
        }
    )
