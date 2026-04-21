<template>
	<view class="min-h-screen bg-gray-50">
		<!-- 顶部统计 -->
		<view class="bg-blue-600 pt-8 pb-12 px-4">
			<view class="flex">
				<view class="flex-1 text-center">
					<text class="block text-white text-2xl font-bold">{{ stats.total || 0 }}</text>
					<text class="block text-gray-100 text-xs mt-1">总报名</text>
				</view>
				<view class="flex-1 text-center">
					<text class="block text-white text-2xl font-bold">{{ stats.paid || 0 }}</text>
					<text class="block text-gray-100 text-xs mt-1">已缴费</text>
				</view>
				<view class="flex-1 text-center">
					<text class="block text-white text-2xl font-bold">{{ stats.unpaid || 0 }}</text>
					<text class="block text-gray-100 text-xs mt-1">未缴费</text>
				</view>
				<view class="flex-1 text-center">
					<text class="block text-white text-2xl font-bold">{{ stats.adminFree || 0 }}</text>
					<text class="block text-gray-100 text-xs mt-1">免缴费</text>
				</view>
			</view>
		</view>

		<!-- 功能菜单 -->
		<view class="mx-3 -mt-4 bg-white rounded-xl overflow-hidden">
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goSearch">
				<text class="iconfont icon-search text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">报名信息查询</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goScan">
				<text class="iconfont icon-scan text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">扫码查询</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goManualRegister">
				<text class="iconfont icon-edit-square text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">手动报名</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goEvents">
				<text class="iconfont icon-tags text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">比赛项目管理</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goBanner">
				<text class="iconfont icon-image text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">首页图片管理</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goEventImages">
				<text class="iconfont icon-fund text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">赛事信息图片</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goNoticeImages">
				<text class="iconfont icon-file-text text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">参赛须知图片</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goSchools">
				<text class="iconfont icon-team text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">学校管理</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center border-b border-gray-100" @tap="goScores">
				<text class="iconfont icon-trophy text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">成绩管理</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
			<view class="p-4 flex items-center" @tap="goSettings">
				<text class="iconfont icon-setting text-gray-800 text-lg mr-3"></text>
				<text class="flex-1 text-gray-800 text-sm">赛事设置</text>
				<text class="iconfont icon-right text-gray-400 text-sm"></text>
			</view>
		</view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
	data() {
		return {
			stats: {}
		};
	},
	async onLoad() {
		const userStore = useUserStore();
		// 先从服务端刷新用户信息，确保 role 同步
		await userStore.fetchUserInfo();
		if (!userStore.isAdmin) {
			uni.showToast({ title: '无权限访问', icon: 'none' });
			setTimeout(() => {
				uni.navigateBack();
			}, 1500);
			return;
		}
		this.loadStats();
	},
	onShow() {
		const userStore = useUserStore();
		if (userStore.isAdmin) {
			this.loadStats();
		}
	},
	methods: {
		async loadStats() {
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'getRegistrationStats',
						openid: userStore.openid
					}
				});
				if (res.result.code === 200) {
					this.stats = res.result.data;
				}
			} catch (e) {
				console.error('加载统计失败:', e);
			}
		},
		goSearch() {
			uni.navigateTo({ url: '/pages/admin/search' });
		},
		goScan() {
			uni.navigateTo({ url: '/pages/admin/scan' });
		},
		goEvents() {
			uni.navigateTo({ url: '/pages/admin/events' });
		},
		goBanner() {
			uni.navigateTo({ url: '/pages/admin/banner' });
		},
		goManualRegister() {
			uni.navigateTo({ url: '/pages/admin/manual-register' });
		},
		goEventImages() {
			uni.navigateTo({ url: '/pages/admin/event-images' });
		},
		goNoticeImages() {
			uni.navigateTo({ url: '/pages/admin/notice-images' });
		},
		goSchools() {
			uni.navigateTo({ url: '/pages/admin/schools' });
		},
		goScores() {
			uni.navigateTo({ url: '/pages/admin/scores' });
		},
		goSettings() {
			uni.navigateTo({ url: '/pages/admin/settings' });
		}
	}
};
</script>

<style>
</style>
