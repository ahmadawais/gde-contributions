export type ActivityType =
	| 'content-creation'
	| 'public-speaking'
	| 'workshop'
	| 'mentoring'
	| 'product-feedback-given'
	| 'interaction-with-googlers'
	| 'stories';

export type ContentType =
	| 'Articles'
	| 'Books'
	| 'Console Projects'
	| 'Demos'
	| 'Newsletters'
	| 'Podcasts'
	| 'Reusable GCP presentations'
	| 'Videos';

export type EventFormat = 'Virtual' | 'In-Person' | 'Hybrid';

export type Country =
	| 'United States'
	| 'Canada'
	| 'United Kingdom'
	| 'Germany'
	| 'France'
	| 'Spain'
	| 'Italy'
	| 'Netherlands'
	| 'Belgium'
	| 'Switzerland'
	| 'Austria'
	| 'Poland'
	| 'Sweden'
	| 'Norway'
	| 'Denmark'
	| 'Finland'
	| 'Ireland'
	| 'Portugal'
	| 'Greece'
	| 'Czech Republic'
	| 'Hungary'
	| 'Romania'
	| 'Bulgaria'
	| 'Croatia'
	| 'Serbia'
	| 'Ukraine'
	| 'Russia'
	| 'Turkey'
	| 'Israel'
	| 'United Arab Emirates'
	| 'Saudi Arabia'
	| 'Egypt'
	| 'South Africa'
	| 'Nigeria'
	| 'Kenya'
	| 'India'
	| 'China'
	| 'Japan'
	| 'South Korea'
	| 'Singapore'
	| 'Malaysia'
	| 'Thailand'
	| 'Indonesia'
	| 'Philippines'
	| 'Vietnam'
	| 'Australia'
	| 'New Zealand'
	| 'Brazil'
	| 'Argentina'
	| 'Chile'
	| 'Colombia'
	| 'Mexico'
	| 'Peru';

export type ProductFeedbackContentType = 'Early access program' | 'Product feedback session';

export type InteractionFormat =
	| 'Virtual'
	| 'In-Person'
	| 'Hybrid'
	| 'Email'
	| 'Phone'
	| 'Chat'
	| 'Video Call'
	| 'Other';

export type InteractionType =
	| 'Feedback'
	| 'Collaboration'
	| 'Consultation'
	| 'Mentoring'
	| 'Review'
	| 'Other';

export type SignificanceType =
	| 'Community Impact'
	| 'Technical Achievement'
	| 'Innovation'
	| 'Leadership'
	| 'Collaboration'
	| 'Other';

export interface AddOptions {
	type?: ActivityType;
	interactive?: boolean;
	title?: string;
	description?: string;
	date?: string;
	url?: string;
	contentType?: string;
	eventFormat?: EventFormat;
	country?: Country;
	city?: string;
	inPersonAttendees?: number;
	attendees?: number;
	readers?: number;
	timeSpent?: number;
	productDescription?: string;
	format?: InteractionFormat;
	interactionType?: InteractionType;
	whyIsSignificant?: string;
	significanceType?: SignificanceType;
	impact?: number;
	tags?: string[];
	additionalInfo?: string;
	additionalLinks?: string;
	private?: boolean;
}

export interface RemoveOptions {
	id?: string;
	interactive?: boolean;
}
