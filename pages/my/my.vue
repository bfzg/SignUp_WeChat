<template>
	<view class="min-h-screen bg-gray-50">
		<!-- 顶部用户区 -->
		<view class="bg-blue-600 pt-8 pb-12 px-4">
			<view class="flex items-center">
				<image class="w-16 h-16 rounded-full bg-white" src="/static/logo.png" mode="aspectFill" />
				<view class="ml-4 flex-1">
					<text class="text-white text-lg font-bold block">微信用户</text>
					<text class="text-blue-200 text-xs mt-1 block" v-if="isLoggedIn">已登录</text>
					<text class="text-blue-200 text-xs mt-1 block" v-else>登录中...</text>
				</view>
			</view>
		</view>

		<!-- 功能列表 -->
		<view class="mx-3 -mt-6 bg-white rounded-xl overflow-hidden">
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goMyRegistrations">
				<text class="text-base mr-2">📋</text>
				<text class="flex-1 text-gray-800 text-sm">我的报名</text>
				<text class="text-gray-400 text-sm">›</text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goMyTicket">
				<text class="text-base mr-2">🎫</text>
				<text class="flex-1 text-gray-800 text-sm">我的准考证</text>
				<text class="text-gray-400 text-sm">›</text>
			</view>
			<view class="p-4 flex items-center" @tap="goDisclaimer">
				<text class="text-base mr-2">📄</text>
				<text class="flex-1 text-gray-800 text-sm">免责声明</text>
				<text class="text-gray-400 text-sm">›</text>
			</view>
		</view>

		<!-- 管理员入口 -->
		<view v-if="isAdmin" class="mx-3 mt-3 bg-white rounded-xl overflow-hidden">
			<view class="p-4 flex items-center" @tap="goAdmin">
				<text class="text-base mr-2">⚙️</text>
				<text class="flex-1 text-gray-800 text-sm font-medium">管理后台</text>
				<text class="text-gray-400 text-sm">›</text>
			</view>
		</view>

		<!-- 退出登录 -->
		<view v-if="isLoggedIn" class="mx-3 mt-3 bg-white rounded-xl overflow-hidden">
			<view class="p-4 flex items-center justify-center" @tap="handleLogout">
				<text class="text-red-500 text-sm">退出登录</text>
			</view>
		</view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
	computed: {
		userStore() {
			return useUserStore();
		},
		isLoggedIn() {
			return this.userStore.isLoggedIn;
		},
		isAdmin() {
			return this.userStore.isAdmin;
		}
	},
	async onShow() {
		const userStore = useUserStore();
		if (!userStore.isLoggedIn) {
			try {
				await userStore.login();
			} catch (e) {
				console.log('静默登录失败:', e);
			}
		} else {
			await userStore.fetchUserInfo();
		}
	},
	methods: {
		handleLogout() {
			uni.showModal({
				title: '提示',
				content: '确定退出登录？',
				success: (res) => {
					if (res.confirm) {
						this.userStore.logout();
						uni.showToast({ title: '已退出', icon: 'success' });
					}
				}
			});
		},
		goMyRegistrations() {
			if (!this.isLoggedIn) {
				uni.showToast({ title: '请先登录', icon: 'none' });
				return;
			}
			uni.navigateTo({ url: '/pages/register/result' });
		},
		goMyTicket() {
			if (!this.isLoggedIn) {
				uni.showToast({ title: '请先登录', icon: 'none' });
				return;
			}
			uni.navigateTo({ url: '/pages/ticket/ticket' });
		},
		goDisclaimer() {
			uni.navigateTo({ url: '/pages/disclaimer/disclaimer' });
		},
		goAdmin() {
			uni.navigateTo({ url: '/pages/admin/index' });
		}
	}
};
</script>

<style>
</style>
