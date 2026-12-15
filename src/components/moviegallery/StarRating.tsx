import clsx from 'clsx';
import { useState } from 'react';

interface StarRatingProps {
	initialRating?: number;
	onRatingChange: (newRating: number) => void;
	maxStars?: number;
	stepSize?: number;
	disabled?: boolean;
	filledColorClass?: string;
	emptyColorClass?: string;
}

const StarIcon: React.FC<{ className?: string }> = ({ className }) => (
	<svg
		className={clsx('w-6 h-6 transition-colors duration-200', className)}
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 24 24"
		fill="currentColor"
		stroke="currentColor"
	>
		<path d="M12 2l3.09 6.31 6.91.89-5 4.87 1.18 6.88-6.18-3.25-6.18 3.25 1.18-6.88-5-4.87 6.91-.89z" />
	</svg>
);

const StarRating: React.FC<StarRatingProps> = ({
	initialRating = 0,
	onRatingChange,
	maxStars = 5,
	stepSize = 1,
	disabled = false,
	filledColorClass = 'text-amber-400',
	emptyColorClass = 'text-gray-300',
}) => {
	const [hoveredRating, setHoveredRating] = useState<number>(0);
	const safeStep = stepSize > 0 && stepSize <= 1 ? stepSize : 1;
	const stepsPerStar = Math.max(1, Math.round(1 / safeStep));
	const displayRating = hoveredRating || initialRating;

	const handleSelect = (value: number, e: React.MouseEvent) => {
		e.stopPropagation();
		if (!disabled) {
			onRatingChange(value);
		}
	};

	return (
		<div
			className={clsx(
				'flex justify-center items-center space-x-1 my-3',
				disabled && 'opacity-50 pointer-events-none'
			)}
			onMouseLeave={() => setHoveredRating(0)}
		>
			{[...Array(maxStars)].map((_, starIndex) => {
				const fillPercent = Math.max(0, Math.min(1, displayRating - starIndex)) * 100;

				return (
					<div
						key={starIndex}
						className="relative inline-block w-6 h-6 cursor-pointer transform transition-transform duration-200 hover:scale-110"
					>
						<StarIcon className={emptyColorClass} />

						<div
							className="absolute inset-0 overflow-hidden pointer-events-none"
							style={{ width: `${fillPercent}%` }}
						>
							<StarIcon className={filledColorClass} />
						</div>

						<div className="absolute inset-0 flex">
							{[...Array(stepsPerStar)].map((_, subIndex) => {
								const value = Number((starIndex + (subIndex + 1) * safeStep).toFixed(2));
								return (
									<button
										key={subIndex}
										type="button"
										aria-label={`Rate ${value} out of ${maxStars}`}
										disabled={disabled}
										className="h-full flex-1 cursor-pointer bg-transparent"
										onMouseEnter={() => setHoveredRating(value)}
										onClick={(e) => handleSelect(value, e)}
									/>
								);
							})}
						</div>
					</div>
				);
			})}
		</div>
	);
};
export default StarRating;
