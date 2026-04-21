<template>
	<view class="score-page bg-gray-50">
		<view class="px-4 pt-3 pb-2 bg-gray-50">
			<view class="bg-white rounded-xl p-3 shadow-sm">
				<view class="flex items-center bg-gray-100 rounded-lg px-3 py-2">
					<input
						class="flex-1 text-sm"
						v-model="ticketNoQuery"
						placeholder="输入准考证号查询成绩"
						confirm-type="search"
						@input="onTicketInput"
						@confirm="searchByTicketNo"
					/>
					<text v-if="ticketNoQuery" class="text-gray-400 text-xs ml-2" @tap="clearTicketNo">清除</text>
				</view>
				<view class="flex mt-2">
					<view class="w-full bg-blue-500 rounded-lg py-2 text-center" @tap="searchByTicketNo">
						<text class="text-white text-xs">按准考证查询</text>
					</view>
				</view>
			</view>
		</view>

		<view v-if="loading" class="flex justify-center items-center pt-24">
			<text class="text-gray-400 text-sm">加载中...</text>
		</view>

		<view
			v-else-if="scoreItems.length === 0"
			class="flex flex-col items-center pt-24 px-6"
		>
			<text class="iconfont icon-trophy text-gray-300 text-5xl mb-4"></text>
			<text class="text-gray-500 text-base font-medium mb-2">暂无成绩数据</text>
			<text class="text-gray-400 text-xs">可输入准考证号查询，或点击“我的成绩”查看本人报名成绩</text>
		</view>

		<scroll-view v-else scroll-y class="score-list px-4 py-3 box-border">
			<view
				v-for="item in scoreItems"
				:key="item._id || item.ticket_no"
				class="bg-white rounded-xl shadow-sm p-4 mb-3"
			>
				<view class="flex items-center flex-wrap">
					<text class="text-gray-800 text-base font-semibold">{{ item.name || '-' }}</text>
					<text class="text-gray-500 text-sm ml-2">{{ item.gender === 'male' ? '男' : item.gender === 'female' ? '女' : '-' }}</text>
					<text class="text-gray-400 text-sm ml-2">{{ item.phone || '-' }}</text>
				</view>
				<text class="text-gray-500 text-sm block mt-1">准考证号：{{ item.ticket_no || '-' }}</text>
				<text class="text-gray-500 text-sm block mt-1">报考项目：{{ item.event_name || '-' }}</text>
				<text class="text-orange-600 text-sm block mt-1">总分：{{ calcTotalPoints(item) }}</text>

				<view class="mt-3 pt-2 border-t border-gray-100">
					<view v-if="!item.event_scores || item.event_scores.length === 0" class="text-gray-400 text-sm">
						暂无该人员成绩
					</view>
					<view v-else>
						<view
							v-for="(score, idx) in item.event_scores"
							:key="(item.ticket_no || item._id || idx) + '-' + score.event_name"
							class="flex items-center justify-between py-1"
						>
							<text class="text-gray-700 text-sm">{{ score.event_name || '-' }}</text>
							<view class="flex items-center">
								<text class="text-blue-600 font-medium text-sm mr-3">成绩：{{ score.score || '-' }}</text>
								<text class="text-orange-600 font-medium text-sm">分数：{{ score.points || '-' }}</text>
							</view>
						</view>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
	data() {
		return {
			loading: true,
			scoreItems: [],
			ticketNoQuery: '',
		};
	},
	onLoad() {
		this.loadMyScores();
	},
	methods: {
		clearTicketNo() {
			this.ticketNoQuery = '';
			this.loadMyScores();
		},
		onTicketInput(e) {
			const value = String((e && e.detail && e.detail.value) || this.ticketNoQuery || '').trim();
			if (!value) {
				this.loadMyScores();
			}
		},
		calcTotalPoints(item) {
			const scores = item?.event_scores || [];
			let total = 0;
			for (const s of scores) {
				const num = Number(s?.points);
				if (!Number.isNaN(num)) total += num;
			}
			return total;
		},
		async loadMyScores() {
			this.loading = true;
			try {
				const userStore = useUserStore();
				if (!userStore.isLoggedIn || !userStore.userInfo?.openid) {
					try {
						await userStore.login();
					} catch (e) {}
				}

				const openid = userStore.userInfo?.openid || userStore.openid || '';
				if (!openid) {
					uni.showToast({ title: '登录状态失效，请重试', icon: 'none' });
					return;
				}

				const myScoresRes = await uniCloud.callFunction({
					name: 'sign-register',
					data: {
						action: 'getMyScores',
						openid
					}
				});

				if (myScoresRes?.result?.code === 200) {
					this.scoreItems = myScoresRes.result.data?.items || [];
				} else {
					this.scoreItems = [];
					console.warn('我的成绩查询失败:', myScoresRes?.result?.message || myScoresRes);
				}
			} catch (e) {
				console.error('查询成绩失败:', e);
				uni.showToast({ title: '查询失败，请重试', icon: 'none' });
			} finally {
				this.loading = false;
			}
		},
		async searchByTicketNo() {
			const ticketNo = String(this.ticketNoQuery || '').trim();
			if (!ticketNo) {
				uni.showToast({ title: '请输入准考证号', icon: 'none' });
				return;
			}

			this.loading = true;
			try {
				const res = await uniCloud.callFunction({
					name: 'sign-register',
					data: {
						action: 'getScoresByTicketNo',
						ticket_no: ticketNo,
					}
				});

				if (res?.result?.code === 200 && res.result.data?.item) {
					this.scoreItems = [res.result.data.item];
				} else {
					this.scoreItems = [];
					uni.showToast({ title: res?.result?.message || '未查询到成绩', icon: 'none' });
				}
			} catch (e) {
				console.error('按准考证查询成绩失败:', e);
				uni.showToast({ title: '查询失败，请重试', icon: 'none' });
			} finally {
				this.loading = false;
			}
		}
	}
};
</script>

<style>
page {
  height: 100%;
}
.score-page {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.score-list {
  flex: 1;
  min-height: 0;
}
</style>