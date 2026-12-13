"""Plain-dict representations shared by several views (camelCase to match the React app)."""


def _media_url(file_field, request=None):
    if not file_field:
        return None
    try:
        url = file_field.url
    except ValueError:
        return None
    if request is not None:
        return request.build_absolute_uri(url)
    return url


def pharmacy_payload(p, include_private=False, request=None):
    owner = getattr(p, "user", None)
    status_val = getattr(p, "status", None) or getattr(owner, "status", "")
    approved_val = getattr(p, "is_approved", status_val == "approved")
    rating_val = getattr(p, "rating", 0)

    data = {
        "id": p.id,
        "name": p.name,
        "location": p.location,
        "address": p.address or p.location,
        "phone": p.contact,
        "email": p.email or getattr(owner, "email", ""),
        "hours": p.hours,
        "approved": bool(approved_val),
        "rating": float(rating_val or 0),
        "status": status_val,
        "logo": _media_url(getattr(p, "logo", None), request=request),
        "image": _media_url(getattr(p, "image", None), request=request),
    }
    if include_private:
        data.update(
            registrationId=p.registration_id,
            ownerEmail=getattr(owner, "email", ""),
            createdAt=p.created_at.isoformat() if getattr(p, "created_at", None) else None,
        )
    return data


def user_payload(user, request=None):
    """Flat 'session' object, same keys the frontend used for its demo session."""
    data = {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "status": user.status,
        "fullName": user.full_name,
        "phone": user.phone,
        "location": user.location,
    }
    pharmacy = getattr(user, "pharmacy", None)
    if pharmacy is not None:
        data.update(
            pharmacyId=pharmacy.id,
            pharmacyName=pharmacy.name,
            registrationId=pharmacy.registration_id,
            contact=pharmacy.contact,
            location=pharmacy.location,
            address=pharmacy.address,
            hours=pharmacy.hours,
            logo=_media_url(getattr(pharmacy, "logo", None), request=request),
            image=_media_url(getattr(pharmacy, "image", None), request=request),
        )
    return data