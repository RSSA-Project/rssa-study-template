import clsx from 'clsx';

export const WelcomeFooter: React.FC<{
	onStudyStart: () => void;
	onStudyContinue: (showForm: boolean) => void;
	disabled?: boolean;
	text?: string;
	loading?: false;
}> = ({ onStudyStart, onStudyContinue, disabled = false, text = 'Next', loading = false }) => {
	return (
	<div className="bg-gray-200 w-full rounded-lg mt-3 p-6">
		<div className="w-full max-w-screen-xl mx-auto flex justify-end">
			<button
				className={clsx(
					'p-3 me-2 rounded-md font-normal',
					disabled
						? 'bg-gray-400 text-gray-500 cursor-not-allowed'
						: 'bg-amber-400 hover:bg-amber-600 text-gray-500 hover:text-gray-100 cursor-pointer'
				)}
				onClick={() => onStudyContinue(true)}
				disabled={disabled} // Added this to natively disable the button too!
			>
				Continue a previous session
			</button>
			<button
				className={clsx(
					'p-3 rounded-md font-normal',
					disabled
						? 'bg-gray-400 text-gray-500 cursor-not-allowed'
						: 'bg-amber-500 hover:bg-amber-600 text-gray-800 hover:text-gray-100 cursor-pointer'
				)}
				onClick={onStudyStart}
				disabled={disabled}
			>
				{!loading ? text : 'Loading...'}
			</button>
		</div>
	</div>
	);
};

export default WelcomeFooter;
