import chalk from 'chalk';

export const banner = () => {
	console.log(`
${chalk.hex('#4285F4')('  ▄▄▄▄  ')}${chalk.hex('#0F9D58')(' ▄▄▄▄  ')}${chalk.hex('#F4B400')(' ▄▄▄▄▄▄')}
${chalk.hex('#4285F4')(' ██     ')}${chalk.hex('#0F9D58')(' ██  ██')}${chalk.hex('#F4B400')(' ██    ')}
${chalk.hex('#4285F4')(' ██  ▄▄▄')}${chalk.hex('#0F9D58')(' ██  ██')}${chalk.hex('#F4B400')(' ██▄▄▄ ')}
${chalk.hex('#4285F4')(' ██   ██')}${chalk.hex('#0F9D58')(' ██  ██')}${chalk.hex('#F4B400')(' ██    ')}
${chalk.hex('#4285F4')('  ▀▀▀▀▀ ')}${chalk.hex('#0F9D58')(' ▀▀▀▀  ')}${chalk.hex('#F4B400')(' ▀▀▀▀▀▀')}

    ${chalk.hex('#5F6368')('Google Developer')}
        ${chalk.hex('#5F6368')('Experts')}

${chalk.bold('GDE Contributions CLI, by Ahmad Awais')}
	`);
};
