import {
    ApiError,
    TelemetryProvider,
    useParticipant,
    useStudy,
    useStudyConfig,
    type StudyStepConfig,
} from '@rssa-project/api';
import { useIsRestoring, useQueryClient } from '@tanstack/react-query';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import LoadingScreen from '../components/loadingscreen/LoadingScreen';
import TestModeConfirmation from '../components/testmode/TestModeConfirmation';
import TestModeIndicator from '../components/testmode/TestModeIndicator';
import usePersistentUrlParams from '../hooks/usePersistentUrlParams';
import { useStudyInitialization } from '../hooks/useStudyInitialization';
import StudyLayout from '../layouts/StudyLayout';
import StudyExitPage from '../pages/StudyExitPage';
import { StudyUrlParamsProvider } from '../providers/StudyUrlParamsContext';
import type { NavigationWrapper, StudyStep } from '../types/rssa.types';

interface RouteWrapperProps {
	componentMap: { [key: string]: React.FC };
	WelcomePage?: React.FC<{
		isStudyReady: boolean;
		onStudyStart: () => void;
		studyId?: string;
		firstStepId?: string;
	}>;
}

const normalizePath = (path: string): string => {
	if (!path) return '/';
	return path.startsWith('/') ? path : `/${path}`;
};

const RouteWrapper: React.FC<RouteWrapperProps> = ({ componentMap, WelcomePage }) => {
	const location = useLocation();
	const navigate = useNavigate();
	const { studyApi } = useStudy();
	const { jwt, setJwt } = useParticipant();
	const queryClient = useQueryClient();
	const isRestoring = useIsRestoring();

	if (studyApi.getJwt() !== jwt) studyApi.setJwt(jwt);

	const [isTestModeConfirmed, setIsTestModeConfirmed] = useState(false);
	const [showExitPage, setShowExitPage] = useState(false);
	const [currentStepData, setCurrentStepData] = useState<StudyStep>();
	const inFlightStepIdRef = useRef<string | null>(null);

	const studyId = useMemo(() => studyApi.getStudyId(), [studyApi]);
	const { data: config, isLoading } = useStudyConfig(studyId!);

	if (!studyId) {
		throw new Error('VITE_STUDY_ID is missing. Please ensure it is set in your environment file.');
	}

	const participantParams = usePersistentUrlParams(studyId);
	const { isInitializing, loadedParticipant } = useStudyInitialization({
		studyId,
		config,
		studyApi,
		participantParams,
	});

	const hasValidJwt = Boolean(jwt);

	const isTestUser = participantParams.participantTypeKey === 'test';
	const shouldShowConfirmation = isTestUser && !isTestModeConfirmed && !showExitPage;

	useEffect(() => {
		if (loadedParticipant?.participant_type?.key === 'test') {
			setIsTestModeConfirmed(true);
		}
	}, [loadedParticipant]);

	const handleConfirmTestMode = () => setIsTestModeConfirmed(true);
	const handleCancelTestMode = () => setShowExitPage(true);

	const resetExpiredSession = useCallback(() => {
		setJwt(null);
		studyApi.setJwt(null);
		setCurrentStepData(undefined);
		queryClient.clear();
		navigate('/', { replace: true });
	}, [setJwt, studyApi, queryClient, navigate]);

	const entryStepPath = useMemo(() => {
		if (!config?.steps?.length) return null;
		const consentStep =
			config.steps.find((s: StudyStepConfig) => s.component_type === 'ConsentStep') || config.steps[0];
		return normalizePath(consentStep.path);
	}, [config?.steps]);

	const loadStepData = useCallback(
		async (stepPath: string, configData: typeof config) => {
			if (!configData) return;

			const normalizedCurrent = normalizePath(stepPath);
			if (normalizedCurrent === '/') return;

			const stepFromConfig = configData.steps.find(
				(step: StudyStepConfig) => normalizePath(step.path) === normalizedCurrent
			);
			if (!stepFromConfig) {
				navigate('/', { replace: true });
				return;
			}

			const isConsentStep = normalizedCurrent === entryStepPath;
			if (!isConsentStep && !hasValidJwt) {
				navigate('/', { replace: true });
				return;
			}

			if (
				stepFromConfig.step_id !== currentStepData?.id &&
				inFlightStepIdRef.current !== stepFromConfig.step_id
			) {
				inFlightStepIdRef.current = stepFromConfig.step_id;
				try {
					const endpoint =
						isConsentStep && !hasValidJwt
							? `studies/${configData.study_id}/steps/first`
							: `steps/${stepFromConfig.step_id}`;
					const response = await studyApi.get<NavigationWrapper<StudyStep>>(endpoint);
					const stepData = response.data || response;

					if (response.next_path) {
						stepData.next = normalizePath(response.next_path);
					}
					setCurrentStepData(stepData);
				} catch (error) {
					console.error('Failed to load step data:', error);
					if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
						resetExpiredSession();
					} else {
						navigate('/', { replace: true });
					}
				} finally {
					inFlightStepIdRef.current = null;
				}
			}
		},
		[studyApi, currentStepData?.id, navigate, entryStepPath, hasValidJwt, resetExpiredSession]
	);

	useEffect(() => {
		if (isRestoring || isInitializing || !config?.steps) return;

		const normalizedCurrent = normalizePath(location.pathname);
		if (normalizedCurrent === '/') {
			if (!hasValidJwt) {
				queryClient.removeQueries({
					predicate: (query) => query.queryKey[0] !== 'studyConfig',
				});
				setCurrentStepData(undefined);
			}
			return;
		}

		loadStepData(normalizedCurrent, config);
	}, [location.pathname, config, isRestoring, isInitializing, hasValidJwt, loadStepData, queryClient]);

	const dynamicRoutes = useMemo(() => {
		if (!config?.steps) return null;

		return config.steps.map((step: StudyStepConfig) => {
			const { step_id, path, component_type } = step;
			const normalizedStepPath = normalizePath(path);
			const isConsentStep = normalizedStepPath === entryStepPath;

			const Component = componentMap[component_type];
			if (!Component) {
				console.warn(`No component found for type: ${component_type}`);
				return null;
			}

			const guardedElement = isConsentStep || hasValidJwt ? <Component /> : <Navigate to="/" replace />;

			return <Route key={step_id} path={normalizedStepPath} element={guardedElement} />;
		});
	}, [config?.steps, componentMap, entryStepPath, hasValidJwt]);

	const contextParams = useMemo(() => {
		if (loadedParticipant?.participant_type?.key) {
			return {
				participantTypeKey: loadedParticipant.participant_type.key,
				externalId: loadedParticipant.external_id || 'N/A',
				isTestMode: loadedParticipant.participant_type.key === 'test' || isTestModeConfirmed,
				sourceMeta: participantParams.sourceMeta || '{}',
			};
		}
		return {
			...participantParams,
			isTestMode: isTestModeConfirmed,
		};
	}, [loadedParticipant, participantParams, isTestModeConfirmed]);

	const handleStartStudy = async () => {
		if (!config?.study_id) return;

		try {
			// Starting a fresh study clears any leftover expired JWT from a previous session
			if (jwt) {
				setJwt(null);
				studyApi.setJwt(null);
				queryClient.clear();
			}

			const response = await studyApi.get<NavigationWrapper<StudyStep>>(`studies/${config.study_id}/steps/first`);
			const firstStep = response.data || response;

			if (firstStep) {
				if (response.next_path) {
					firstStep.next = normalizePath(response.next_path);
				}
				const targetPath = normalizePath(firstStep.path);
				setCurrentStepData(firstStep);
				navigate(targetPath);
			}
		} catch (error) {
			console.error('Failed to start study:', error);
		}
	};

	if (showExitPage) return <StudyExitPage />;
	if (isRestoring) return <div className="p-8 font-semibold">Restoring session...</div>;
	if (isLoading || !config) return <LoadingScreen loading={true} message={'Loading Study Configuration...'} />;
	if (WelcomePage === undefined) return <h1>No landing page defined.</h1>;

	return (
		<StudyUrlParamsProvider params={contextParams}>
			<TelemetryProvider apiClient={studyApi}>
				{isTestModeConfirmed && <TestModeIndicator studyStep={currentStepData} />}
				<TestModeConfirmation
					isOpen={shouldShowConfirmation}
					onConfirm={handleConfirmTestMode}
					onCancel={handleCancelTestMode}
				/>
				{!shouldShowConfirmation && (
					<Suspense fallback={<div className="p-8 w-full h-full">Loading step component...</div>}>
						<Routes>
							<Route
								path="/"
								element={
									<WelcomePage
										isStudyReady={!isLoading}
										onStudyStart={handleStartStudy}
										studyId={studyId}
										firstStepId={config.steps?.[0]?.step_id}
									/>
								}
							/>
							<Route element={<StudyLayout stepApiData={currentStepData} />}>{dynamicRoutes}</Route>
							<Route path="*" element={<Navigate to="/" replace />} />
						</Routes>
					</Suspense>
				)}
			</TelemetryProvider>
		</StudyUrlParamsProvider>
	);
};

export default RouteWrapper;
