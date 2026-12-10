export const appDisplay = $state({ isStandalone: false });

export const startAppDisplay = () => {
	const mode = window.matchMedia('(display-mode: standalone)');
	const update = () => {
		appDisplay.isStandalone =
			mode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
		document.documentElement.classList.toggle(
			'[touch-action:pan-x_pan-y]',
			appDisplay.isStandalone
		);
	};
	const preventGesture = (event: Event) => {
		if (appDisplay.isStandalone && event.cancelable) event.preventDefault();
	};
	const preventPinch = (event: TouchEvent) => {
		if (event.touches.length > 1) preventGesture(event);
	};
	const preventWheelZoom = (event: WheelEvent) => {
		if (event.ctrlKey) preventGesture(event);
	};
	const preventKeyZoom = (event: KeyboardEvent) => {
		if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '0'].includes(event.key))
			preventGesture(event);
	};
	update();
	mode.addEventListener('change', update);
	window.addEventListener('pageshow', update);
	document.addEventListener('gesturestart', preventGesture, { passive: false });
	document.addEventListener('gesturechange', preventGesture, { passive: false });
	document.addEventListener('touchmove', preventPinch, { passive: false });
	document.addEventListener('wheel', preventWheelZoom, { passive: false });
	document.addEventListener('keydown', preventKeyZoom);
	return () => {
		mode.removeEventListener('change', update);
		window.removeEventListener('pageshow', update);
		document.removeEventListener('gesturestart', preventGesture);
		document.removeEventListener('gesturechange', preventGesture);
		document.removeEventListener('touchmove', preventPinch);
		document.removeEventListener('wheel', preventWheelZoom);
		document.removeEventListener('keydown', preventKeyZoom);
		document.documentElement.classList.remove('[touch-action:pan-x_pan-y]');
		appDisplay.isStandalone = false;
	};
};
