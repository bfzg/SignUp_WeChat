<template>
	<view class="min-h-screen bg-gray-50">
		<!-- 顶部操作栏 -->
		<view class="bg-white p-3 flex items-center">
			<text class="flex-1 text-gray-800 font-bold text-base">比赛项目管理</text>
			<view class="bg-blue-500 rounded-lg px-4 py-2" @tap="showAddForm">
				<text class="text-white text-sm">+ 添加项目</text>
			</view>
		</view>

		<!-- 项目列表 -->
		<view class="px-3 mt-3">
			<view v-if="loading" class="text-center py-8">
				<text class="text-gray-400 text-sm">加载中...</text>
			</view>
			<view v-else-if="events.length === 0" class="text-center py-8">
				<text class="text-gray-400 text-sm">暂无比赛项目</text>
			</view>
			<view
				v-for="item in events"
				:key="item._id"
				class="bg-white rounded-xl p-4 mb-3"
			>
				<view class="flex items-center mb-2">
					<text class="text-gray-800 text-sm font-bold flex-1">{{ item.name }}</text>
					<text v-if="item.is_required" class="text-xs px-2 py-1 rounded text-blue-600 bg-blue-50 mr-2">必考</text>
					<text
						class="text-xs px-2 py-1 rounded"
						:class="item.status === 'active' ? 'text-gray-900 bg-gray-100' : 'text-gray-500 bg-gray-100'"
					>
						{{ item.status === 'active' ? '已启用' : '已停用' }}
					</text>
				</view>
				<view class="flex items-center mb-2">
					<text class="text-gray-500 text-xs">编号: {{ item.code || '-' }}</text>
					<text class="text-gray-500 text-xs ml-4">费用: ¥{{ (item.fee / 100).toFixed(2) }}</text>
					<text class="text-gray-500 text-xs ml-4">排序: {{ item.sort_order || 0 }}</text>
				</view>
				<view class="flex items-center">
					<view class="flex-1"></view>
					<view class="mr-3" @tap="editEvent(item)">
						<text class="text-blue-600 text-xs">编辑</text>
					</view>
					<view
						class="mr-3"
						v-if="!item.is_required"
						@tap="toggleStatus(item)"
					>
						<text class="text-orange-600 text-xs">{{ item.status === 'active' ? '停用' : '启用' }}</text>
					</view>
					<view v-if="!item.is_required" @tap="deleteEvent(item)">
						<text class="text-red-500 text-xs">删除</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 添加/编辑弹窗 -->
		<view v-if="formVisible" class="form-mask" @tap="formVisible = false">
			<view class="form-popup" @tap.stop>
				<text class="block text-gray-800 font-bold text-base mb-4">
					{{ editingId ? '编辑项目' : '添加项目' }}
				</text>

				<view class="mb-3">
					<text class="text-gray-600 text-xs mb-1 block">项目名称</text>
					<input class="bg-gray-100 rounded-lg px-3 py-2 text-sm" placeholder="如：1000米" v-model="form.name" :disabled="editingIsRequired" />
				</view>
				<view class="mb-3">
					<text class="text-gray-600 text-xs mb-1 block">项目编号（2位数字，用于准考证号）</text>
					<input class="bg-gray-100 rounded-lg px-3 py-2 text-sm" placeholder="如：01" v-model="form.code" :disabled="editingIsRequired" />
				</view>
				<view class="mb-3">
					<text class="text-gray-600 text-xs mb-1 block">报名费用（单位：分）</text>
					<input class="bg-gray-100 rounded-lg px-3 py-2 text-sm" type="number" placeholder="如：5000 表示 50 元" v-model="form.fee" />
				</view>
				<view class="mb-4">
					<text class="text-gray-600 text-xs mb-1 block">排序权重（数字越小越靠前）</text>
					<input class="bg-gray-100 rounded-lg px-3 py-2 text-sm" type="number" placeholder="如：1" v-model="form.sort_order" />
				</view>

				<view class="flex">
					<view class="flex-1 text-center py-2 mr-2 bg-gray-100 rounded-lg" @tap="formVisible = false">
						<text class="text-gray-600 text-sm">取消</text>
					</view>
					<view class="flex-1 text-center py-2 ml-2 bg-blue-500 rounded-lg" @tap="submitForm">
						<text class="text-white text-sm">{{ editingId ? '保存' : '添加' }}</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
	data() {
		return {
			events: [],
			loading: false,
			formVisible: false,
			editingId: '',
			editingIsRequired: false,
			form: {
				name: '',
				code: '',
				fee: '',
				sort_order: ''
			}
		};
	},
	onLoad() {
		this.loadEvents();
	},
	methods: {
		async loadEvents() {
			this.loading = true;
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: { action: 'listEvents', openid: userStore.openid }
				});
				if (res.result.code === 200) {
					this.events = res.result.data;
				}
			} catch (e) {
				console.error(e);
				uni.showToast({ title: '加载失败', icon: 'none' });
			}
			this.loading = false;
		},
		showAddForm() {
			this.editingId = '';
			this.editingIsRequired = false;
			this.form = { name: '', code: '', fee: '', sort_order: '' };
			this.formVisible = true;
		},
		editEvent(item) {
			this.editingId = item._id;
			this.editingIsRequired = !!item.is_required;
			this.form = {
				name: item.name,
				code: item.code || '',
				fee: String(item.fee || 0),
				sort_order: String(item.sort_order || 0)
			};
			this.formVisible = true;
		},
		async submitForm() {
			if (!this.form.name.trim()) {
				uni.showToast({ title: '请输入项目名称', icon: 'none' });
				return;
			}

			uni.showLoading({ title: '保存中...' });
			try {
				const userStore = useUserStore();
				const action = this.editingId ? 'updateEvent' : 'addEvent';
				const data = {
					action,
					openid: userStore.openid,
					name: this.form.name,
					code: this.form.code,
					fee: this.form.fee,
					sort_order: this.form.sort_order
				};
				if (this.editingId) {
					data.event_id = this.editingId;
				}

				const res = await uniCloud.callFunction({ name: 'sign-admin', data });
				uni.hideLoading();

				if (res.result.code === 200) {
					uni.showToast({ title: res.result.message, icon: 'success' });
					this.formVisible = false;
					this.loadEvents();
				} else {
					uni.showToast({ title: res.result.message, icon: 'none' });
				}
			} catch (e) {
				uni.hideLoading();
				console.error(e);
				uni.showToast({ title: '操作失败', icon: 'none' });
			}
		},
		async toggleStatus(item) {
			const newStatus = item.status === 'active' ? 'disabled' : 'active';
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'updateEvent',
						openid: userStore.openid,
						event_id: item._id,
						status: newStatus
					}
				});
				if (res.result.code === 200) {
					uni.showToast({ title: '操作成功', icon: 'success' });
					this.loadEvents();
				}
			} catch (e) {
				console.error(e);
			}
		},
		deleteEvent(item) {
			uni.showModal({
				title: '确认删除',
				content: `确定删除项目「${item.name}」？`,
				success: async (res) => {
					if (!res.confirm) return;
					try {
						const userStore = useUserStore();
						const result = await uniCloud.callFunction({
							name: 'sign-admin',
							data: {
								action: 'deleteEvent',
								openid: userStore.openid,
								event_id: item._id
							}
						});
						if (result.result.code === 200) {
							uni.showToast({ title: '删除成功', icon: 'success' });
							this.loadEvents();
						} else {
							uni.showToast({ title: result.result.message, icon: 'none' });
						}
					} catch (e) {
						console.error(e);
						uni.showToast({ title: '删除失败', icon: 'none' });
					}
				}
			});
		}
	}
};
</script>

<style>
.form-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: rgba(0, 0, 0, 0.5);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 999;
}
.form-popup {
	background: #fff;
	border-radius: 16px;
	padding: 24px;
	width: 85%;
}
</style>
