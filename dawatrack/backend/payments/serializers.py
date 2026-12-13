def payment_payload(p, admin=False):
    orders = list(p.orders.all())
    data = {
        "id": p.id,
        "status": p.status,
        "statusLabel": p.get_status_display(),
        "amount": p.amount,
        "phone": p.phone if admin else f"{p.phone[:6]}***{p.phone[-3:]}",
        "receipt": p.mpesa_receipt,
        "message": p.result_desc,
        "orderIds": [o.id for o in orders],
        "references": [o.reference for o in orders],
        "createdAt": p.created_at.isoformat(),
        "transactionDate": p.transaction_date.isoformat() if p.transaction_date else None,
    }
    if admin:
        data.update(
            customer=p.user.full_name or p.user.email if p.user else "(deleted user)",
            checkoutRequestId=p.checkout_request_id,
            resultCode=p.result_code,
        )
    return data
