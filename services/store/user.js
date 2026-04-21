import { defineStore } from 'pinia';

export const useUserStore = defineStore('user', {
	state: () => ({
		isLoggedIn: false,
		userInfo: {
			_id: '',
			openid: '',
			role: 'user'
		}
	}),
	getters: {
		isAdmin: (state) => state.userInfo.role === 'admin',
		userId: (state) => state.userInfo._id,
		openid: (state) => state.userInfo.openid
	},
	actions: {
		async login() {
			try {
				const loginRes = await new Promise((resolve, reject) => {
					uni.login({
						provider: 'weixin',
						success: resolve,
						fail: reject
					});
				});
				const code = loginRes.code;
				if (!code) {
					throw new Error('获取微信 code 失败');
				}
				const res = await uniCloud.callFunction({
					name: 'sign-user',
					data: { action: 'login', code }
				});
				const result = res.result;
				if (result.code === 200) {
					this.userInfo = result.data;
					this.isLoggedIn = true;
					return result.data;
				}
				throw new Error(result.message || '登录失败');
			} catch (e) {
				console.error('登录失败:', e);
				throw e;
			}
		},
		async fetchUserInfo() {
			if (!this.userInfo.openid) return null;
			try {
				const res = await uniCloud.callFunction({
					name: 'sign-user',
					data: { action: 'getInfo', openid: this.userInfo.openid }
				});
				const result = res.result;
				if (result.code === 200) {
					this.userInfo = result.data;
					this.isLoggedIn = true;
					return result.data;
				}
				return null;
			} catch (e) {
				console.error('获取用户信息失败:', e);
				return null;
			}
		},
		async checkAdmin() {
			if (!this.userInfo.openid) return false;
			try {
				const res = await uniCloud.callFunction({
					name: 'sign-user',
					data: { action: 'checkAdmin', openid: this.userInfo.openid }
				});
				return res.result.code === 200 && res.result.data.isAdmin;
			} catch (e) {
				return false;
			}
		},
		logout() {
			this.isLoggedIn = false;
			this.userInfo = {
				_id: '',
				openid: '',
				role: 'user'
			};
		}
	},
	persist: {
		storage: {
			getItem(key) {
				return uni.getStorageSync(key);
			},
			setItem(key, value) {
				uni.setStorageSync(key, value);
			}
		}
	}
});
