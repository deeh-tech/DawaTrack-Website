from rest_framework.routers import DefaultRouter

from .views import ListingViewSet, MedicineViewSet, OfferViewSet

router = DefaultRouter()
router.register("medicines", MedicineViewSet, basename="medicine")
router.register("listings", ListingViewSet, basename="listing")
router.register("offers", OfferViewSet, basename="offer")
urlpatterns = router.urls
