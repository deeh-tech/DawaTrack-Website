function getPharmacyDirectionsUrl(pharmacy) {
  if (!pharmacy) return 'https://www.google.com/maps'

  const lat = pharmacy.latitude ?? pharmacy.lat
  const lng = pharmacy.longitude ?? pharmacy.lng

  if (
    lat !== undefined &&
    lat !== null &&
    lat !== '' &&
    lng !== undefined &&
    lng !== null &&
    lng !== ''
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`
  }

  const place = pharmacy.location || pharmacy.address || ''
  const query = [pharmacy.name, place].filter(Boolean).join(', ') || 'pharmacy'
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
}