// The optional category scores students give besides the overall rating.
export const REVIEW_CATEGORIES = [
  { key: 'value', field: 'value_rating', label: 'Value for money' },
  { key: 'location', field: 'location_rating', label: 'Location' },
  { key: 'safety', field: 'safety_rating', label: 'Safety' },
  { key: 'cleanliness', field: 'cleanliness_rating', label: 'Cleanliness' },
  { key: 'management', field: 'management_rating', label: 'Management' },
  { key: 'facilities', field: 'facilities_rating', label: 'Facilities' },
];

const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** 4.3 → "Very good": the word for a score, as used on the review form. */
export const ratingWord = (score) => (score ? RATING_WORDS[Math.max(1, Math.min(5, Math.round(score)))] : '');

export const REVIEW_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
  { value: 'helpful', label: 'Most helpful' },
];
