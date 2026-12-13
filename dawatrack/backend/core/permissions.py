from rest_framework.permissions import BasePermission


class _RolePermission(BasePermission):
    role = None
    require_approved = False

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.role == self.role):
            return False
        if self.require_approved and user.status != "approved":
            return False
        return True


class IsAdminRole(_RolePermission):
    role = "admin"
    message = "Administrator access required."


class IsCustomer(_RolePermission):
    role = "customer"
    message = "Customer account required."


class IsPharmacyRole(_RolePermission):
    role = "pharmacy"
    message = "Pharmacy account required."


class IsApprovedPharmacy(_RolePermission):
    role = "pharmacy"
    require_approved = True
    message = "Your pharmacy must be approved by an administrator before you can do this."
