import { getToken } from './token.js';

export interface AdvocuClient {
	request: <T>(endpoint: string, data: unknown) => Promise<T>;
}

export const auth = async (): Promise<AdvocuClient> => {
	const token = await getToken();
	const baseUrl = 'https://api.advocu.com/personal-api/v1/gde';

	return {
		request: async <T>(endpoint: string, data: unknown): Promise<T> => {
			const url = `${baseUrl}/activity-drafts/${endpoint}`;

			const response = await fetch(url, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(data)
			});

			if (!response.ok) {
				const errorText = await response.text();
				let errorMessage = `Advocu API error (${response.status})`;

				if (response.status === 401) {
					errorMessage =
						'Authentication failed. Your Advocu access token may be expired or invalid.';
				} else if (response.status === 400) {
					errorMessage = `API rejected the request: ${errorText}`;
				} else if (response.status === 429) {
					errorMessage = 'Rate limit exceeded (30 requests/minute). Please wait and try again.';
				} else {
					errorMessage = `API error (${response.status}): ${errorText}`;
				}

				throw new Error(errorMessage);
			}

			return (await response.json()) as T;
		}
	};
};
