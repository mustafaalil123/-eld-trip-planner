from django.urls import path
from . import views

urlpatterns = [
    path('trip/calculate/', views.calculate_trip, name='calculate_trip'),
    path('trip/geocode/', views.geocode_location, name='geocode_location'),
    path('health/', views.health_check, name='health_check'),
]
