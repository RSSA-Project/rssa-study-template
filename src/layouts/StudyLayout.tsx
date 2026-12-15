import { useTelemetry } from '@rssa-project/api';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import LoadingScreen from '../components/loadingscreen/LoadingScreen';
import NextButton from '../components/NextButton';
import { useNextButtonControl, useStepCompletion } from '../hooks';
import { NextButtonControlProvider, PageCompletionProvider, StepCompletionProvider } from '../providers';
import type { StudyStep } from '../types/rssa.types';
import type { StudyLayoutContextType } from '../types/study.types';
import Footer from './StudyFooter';
import Header from './StudyHeader';

interface StudyLayoutProps {
	stepApiData: StudyStep | undefined;
}

const StudyLayoutContent: React.FC<StudyLayoutProps> = ({ stepApiData }) => {
	const navigate = useNavigate();

	const { trackEvent } = useTelemetry();
	const startTime = useRef<number>(0);

	const [buttonLoader, setButtonLoader] = useState<boolean>(false);
	const { isStepComplete, setIsStepComplete } = useStepCompletion();
	const { setButtonControl, buttonControl } = useNextButtonControl();
	const prevStepIdRef = useRef<string | undefined>(undefined);

	const handleButtonLoaderState = useCallback(
		(showLoader: boolean) => setButtonLoader(showLoader),
		[setButtonLoader]
	);

	const handleNextButtonClick = useCallback(() => {
		if (!stepApiData) return;

		const durationMs = Math.round(performance.now() - startTime.current);
		trackEvent('step_completed', {
			step: { id: stepApiData.id, name: stepApiData.name },
			duration_ms: durationMs,
		});

		navigate(stepApiData.next!);
		setIsStepComplete(false);

		startTime.current = performance.now();
	}, [stepApiData, navigate, setIsStepComplete, trackEvent]);

	useEffect(() => {
		if (!stepApiData?.id) return;
		if (prevStepIdRef.current !== stepApiData.id) {
			prevStepIdRef.current = stepApiData.id;
			startTime.current = performance.now();
			window.scrollTo({ top: 0, behavior: 'smooth' });
			setButtonControl({
				label: 'Next',
				action: handleNextButtonClick,
				isDisabled: !isStepComplete,
			});
			return;
		}
		if (buttonControl.label === 'Next' || buttonControl.label === 'Continue to Next Step') {
			setButtonControl({
				label: 'Next',
				action: handleNextButtonClick,
				isDisabled: !isStepComplete,
			});
		}
	}, [stepApiData?.id, handleNextButtonClick, isStepComplete, setButtonControl, buttonControl.label]);

	// useEffect(() => {
	// 	if (stepApiData?.id) {
	// 		startTime.current = performance.now();
	// 		window.scrollTo({ top: 0, behavior: 'smooth' });
	// 	}
	// }, [stepApiData?.id]);

	// useEffect(() => {
	// 	if (buttonControl.label === 'Next' || buttonControl.label === 'Continue to Next Step') {
	// 		setButtonControl({
	// 			label: 'Next',
	// 			action: handleNextButtonClick,
	// 			isDisabled: !isStepComplete,
	// 		});
	// 	}
	// }, [handleNextButtonClick, isStepComplete, setButtonControl, buttonControl.label]);

	const handleNextButtonReset = useCallback(() => {
		setButtonControl({
			label: 'Next',
			action: handleNextButtonClick,
			isDisabled: !isStepComplete,
		});
	}, [isStepComplete, setButtonControl, handleNextButtonClick]);

	const outletContextValue: StudyLayoutContextType = useMemo(
		() => ({
			studyStep: stepApiData!,
			resetNextButton: handleNextButtonReset,
			showButtonLoader: handleButtonLoaderState,
		}),
		[stepApiData, handleNextButtonReset, handleButtonLoaderState]
	);

	if (!stepApiData)
		return (
			<div className="justify-items-center align-middle min-w-270 min-h-90">
				<LoadingScreen loading={!stepApiData} message={'Study page is loading'} />
			</div>
		);

	return (
		<div>
			<Header
				title={stepApiData?.title || stepApiData?.name || 'Step missing title.'}
				content={
					stepApiData?.instructions ||
					stepApiData?.description ||
					'Step is missing description or instructions.'
				}
			/>
			<div className="px-2 rounded-md mb-24 w-full max-w-7xl mx-auto">
				<Outlet context={outletContextValue} />
				<nav className="p-4 bg-gray-200 mt-3 max-w-7xl mx-auto flex justify-end">
					{stepApiData?.next && (
						<NextButton
							handleClick={buttonControl.action}
							disabled={buttonControl.isDisabled}
							loading={buttonLoader}
						>
							{buttonControl.label}
						</NextButton>
					)}
				</nav>
			</div>
			<Footer />
		</div>
	);
};

const StudyLayout = ({ stepApiData }: StudyLayoutProps) => {
	return (
		<StepCompletionProvider>
			<PageCompletionProvider>
				<NextButtonControlProvider>
					<StudyLayoutContent stepApiData={stepApiData} />
				</NextButtonControlProvider>
			</PageCompletionProvider>
		</StepCompletionProvider>
	);
};

export default StudyLayout;
