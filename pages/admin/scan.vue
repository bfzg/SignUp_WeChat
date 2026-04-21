<template>
	<view class="min-h-screen bg-gray-50 p-4">
		<!-- 扫码按钮 -->
		<view class="bg-white rounded-xl p-6 mb-4">
			<view class="flex flex-col items-center" @tap="startScan">
				<text class="text-5xl mb-3">📷</text>
				<text class="text-gray-800 font-bold text-lg mb-1">扫码查询</text>
				<text class="text-gray-500 text-sm">扫描准考证二维码查看报名信息</text>
			</view>
		</view>

		<!-- 手动输入 -->
		<view class="bg-white rounded-xl p-4 mb-4">
			<text class="block text-gray-800 font-bold text-sm mb-3">手动输入准考证号</text>
			<view class="flex items-center">
				<input
					class="flex-1 bg-gray-100 rounded-lg px-3 py-2 text-sm"
					placeholder="请输入准考证号"
					v-model="ticketNo"
					@confirm="queryByTicketNo"
				/>
				<view class="ml-2 bg-blue-500 rounded-lg px-4 py-2" @tap="queryByTicketNo">
					<text class="text-white text-sm">查询</text>
				</view>
			</view>
		</view>

		<!-- 查询结果 -->
		<view v-if="result" class="bg-white rounded-xl p-4">
			<text class="block text-gray-800 font-bold text-sm mb-3">查询结果</text>
			<view class="mb-2" v-for="(row, idx) in resultRows" :key="idx">
				<text class="text-gray-500 text-xs">{{ row.label }}</text>
				<text class="block text-gray-800 text-sm mt-1">{{ row.value }}</text>
			</view>
		</view>

		<view v-if="notFound" class="bg-white rounded-xl p-6 text-center">
			<text class="text-gray-400 text-sm">未找到该准考证号对应的报名记录</text>
		</view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';
import dayjs from 'dayjs';

export default {
	data() {
		return {
			ticketNo: '',
			result: null,
			resultRows: [],
			notFound: false
		};
	},
	methods: {
		startScan() {
			uni.scanCode({
				onlyFromCamera: false,
				scanType: ['qrCode', 'barCode'],
				success: (res) => {
					console.log('扫码结果:', res);
					const code = res.result || '';
					// 尝试从扫码结果中提取准考证号
					const ticketMatch = code.match(/\d{10,}/);
					if (ticketMatch) {
						this.ticketNo = ticketMatch[0];
						this.queryByTicketNo();
					} else {
						this.ticketNo = code;
						this.queryByTicketNo();
					}
				},
				fail: (err) => {
					if (err.errMsg && err.errMsg.indexOf('cancel') > -1) return;
					uni.showToast({ title: '扫码失败', icon: 'none' });
				}
			});
		},
		async queryByTicketNo() {
			const no = this.ticketNo.trim();
			if (!no) {
				uni.showToast({ title: '请输入准考证号', icon: 'none' });
				return;
			}

			this.result = null;
			this.notFound = false;
			uni.showLoading({ title: '查询中...' });

			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'searchRegistration',
						openid: userStore.openid,
						keyword: no
					}
				});
				uni.hideLoading();

				if (res.result.code === 200 && res.result.data.list.length > 0) {
					const item = res.result.data.list[0];
					this.result = item;
					this.resultRows = [
						{ label: '准考证号', value: item.ticket_no },
						{ label: '姓名', value: item.name },
						{ label: '性别', value: item.gender === 'male' ? '男' : '女' },
						{ label: '学校', value: item.school },
						{ label: '手机号', value: item.phone },
						{ label: '身份证号', value: item.id_card },
						{ label: '比赛项目', value: item.event_name },
						{ label: '缴费状态', value: this.paymentText(item.payment_status) },
						{ label: '报名方式', value: item.registered_by === 'admin' ? '管理员报名' : '自主报名' },
						{ label: '报名时间', value: item.create_time ? dayjs(item.create_time).format('YYYY-MM-DD HH:mm') : '' }
					];
				} else {
					this.notFound = true;
				}
			} catch (e) {
				uni.hideLoading();
				console.error(e);
				uni.showToast({ title: '查询失败', icon: 'none' });
			}
		},
		paymentText(status) {
			const map = { paid: '已缴费', unpaid: '未缴费', admin_free: '免缴费' };
			return map[status] || status;
		}
	}
};
</script>

<style>
</style>
