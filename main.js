import {
	createPinia,
} from 'pinia';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import App from './App';

const getCurrentPageRoute = () => {
	try {
		const pages = getCurrentPages();
		const current = pages[pages.length - 1];
		if (!current) return '/pages/index/index';
		return `/${current.route || 'pages/index/index'}`;
	} catch (e) {
		return '/pages/index/index';
	}
};

const buildSharePayload = () => ({
	title: '赛事报名',
	path: getCurrentPageRoute(),
});

const shareMixin = {
	onLoad() {
		if (typeof uni.showShareMenu === 'function') {
			uni.showShareMenu({
				menus: ['shareAppMessage', 'shareTimeline'],
			});
		}
	},
	onShareAppMessage() {
		return buildSharePayload();
	},
	onShareTimeline() {
		return {
			title: '赛事报名',
			query: getCurrentPageRoute().replace(/^\//, ''),
		};
	},
};

// #ifdef VUE3
const pinia = createPinia()
import {
	createSSRApp,
} from 'vue'
export function createApp() {
	const app = createSSRApp(App)
	app.use(pinia.use(piniaPluginPersistedstate));
	app.mixin(shareMixin);
	return {
		app,
	}
}
// #endif