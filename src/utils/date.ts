export const getISODate = (): string => {
	return new Date().toISOString().split('T')[0];
};
