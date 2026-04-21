<template>
	<view class="min-h-screen bg-gray-50">
		<!-- 提示 -->
		<view class="mx-3 mt-3 bg-white rounded-xl p-4">
			<text class="block text-gray-800 font-bold text-base">管理员手动报名</text>
			<text class="block text-gray-500 text-xs mt-1">手动报名的选手自动标记为「免缴费」状态</text>
		</view>

		<!-- 表单卡片 -->
		<view class="mx-3 mt-3 bg-white rounded-xl overflow-hidden">
			<!-- 姓名 -->
			<view class="form-row">
				<text class="form-label">姓名</text>
				<input class="form-input" placeholder="请输入姓名" v-model="form.name" />
			</view>

			<!-- 性别 -->
			<view class="form-row">
				<text class="form-label">性别</text>
				<view class="form-control">
					<picker class="form-picker-wrap" :range="genderOptions" :range-key="'label'" :value="genderIndex" @change="onGenderChange">
						<view class="form-picker">
							<text class="text-gray-900 text-sm">{{ genderOptions[genderIndex].label }}</text>
							<text class="text-gray-400 text-sm ml-1">›</text>
						</view>
					</picker>
				</view>
			</view>

			<!-- 衣服尺码 -->
			<!-- <view class="form-row">
				<text class="form-label">衣服尺码</text>
				<view class="form-control">
					<picker class="form-picker-wrap" :range="sizeOptions" :range-key="'label'" :value="sizeIndex" @change="onSizeChange">
						<view class="form-picker">
							<text :class="form.clothes_size ? 'text-gray-900' : 'text-gray-400'" class="text-sm">
								{{ form.clothes_size ? sizeOptions[sizeIndex].label : '请选择衣服尺码' }}
							</text>
							<text class="text-gray-400 text-sm ml-1">›</text>
						</view>
					</picker>
				</view>
			</view> -->

				<!-- 学校 -->
			<view class="form-row" @tap="openSchoolPicker">
				<text class="form-label">所属学校</text>
				<view class="form-picker">
					<text :class="form.school ? 'text-gray-900' : 'text-gray-400'" class="text-sm">{{ form.school || '请选择学校' }}</text>
					<text class="text-gray-400 text-sm ml-1">›</text>
				</view>
			</view>

			<!-- 手机号 -->
			<view class="form-row">
				<text class="form-label">手机号</text>
				<input class="form-input" type="number" placeholder="请输入手机号" v-model="form.phone" maxlength="11" />
			</view>

			<!-- 身份证号 -->
			<view class="form-row">
				<text class="form-label">身份证号</text>
				<input class="form-input" placeholder="请输入18位身份证号" v-model="form.id_card" maxlength="18" />
			</view>

			<!-- 是否报考体育特长生 -->
			<view class="form-row">
				<text class="form-label">体育特长生</text>
				<view class="form-control flex justify-end">
					<switch
						:checked="form.is_sports_talent"
						@change="form.is_sports_talent = $event.detail.value"
						color="#3b82f6"
						style="transform: scale(0.8)"
					/>
				</view>
			</view>
		</view>

		<!-- 必考项目 -->
		<view class="mx-3 mt-3 bg-white rounded-xl p-4">
			<text class="block text-gray-800 text-sm font-bold mb-2">必考项目</text>
			<view class="bg-blue-500 rounded-lg px-4 py-3">
				<text class="text-white text-sm font-medium">{{ requiredEventName }}</text>
			</view>
		</view>

		<!-- 选考项目（多选） -->
		<view class="mx-3 mt-3 bg-white rounded-xl p-4">
			<text class="block text-gray-800 text-sm font-bold mb-2">选考项目 <text class="text-gray-400 font-normal text-xs">（可多选，最多2项）</text></text>
			<view class="flex flex-wrap">
				<view
					v-for="(item, index) in optionalEvents"
					:key="index"
					class="px-4 py-2 rounded-lg mr-2 mb-2 border border-dashed"
					:class="form.optional_events.includes(item) ? 'bg-blue-500 border-blue-500' : 'bg-white border-gray-200'"
					@tap="toggleOptionalEvent(item)"
				>
					<text
						class="text-sm"
						:class="form.optional_events.includes(item) ? 'text-white' : 'text-gray-600'"
					>{{ item }}</text>
				</view>
			</view>
		</view>

		<!-- 已选项目汇总 -->
		<view class="mx-3 mt-3 bg-white rounded-xl p-4">
			<text class="block text-gray-800 text-sm font-bold mb-2">已选报考项目</text>
			<text class="text-gray-900 text-sm">{{ allSelectedText }}</text>
		</view>

		<!-- 提交按钮 -->
		<view class="mx-3 mt-4">
			<view
				class="bg-blue-500 rounded-xl py-3 text-center"
				:class="submitting ? 'opacity-50' : ''"
				@tap="submitRegister"
			>
				<text class="text-white text-sm font-medium">{{ submitting ? '提交中...' : '提交报名' }}</text>
			</view>
		</view>

		<!-- 成功结果 -->
		<view v-if="result" class="mx-3 mt-3 bg-white rounded-xl p-4">
			<text class="block text-gray-900 font-bold text-base mb-3">报名成功</text>
			<view class="mb-2">
				<text class="text-gray-500 text-xs">准考证号</text>
				<text class="block text-gray-800 text-lg font-bold mt-1">{{ result.ticket_no }}</text>
			</view>
			<view class="mb-2">
				<text class="text-gray-500 text-xs">姓名</text>
				<text class="block text-gray-800 text-sm mt-1">{{ result.name }}</text>
			</view>
			<view class="mb-2">
				<text class="text-gray-500 text-xs">比赛项目</text>
				<text class="block text-gray-800 text-sm mt-1">{{ result.event_name }}</text>
			</view>
			<view>
				<text class="text-gray-500 text-xs">缴费状态</text>
				<text class="block text-gray-900 text-sm mt-1 font-medium">免缴费</text>
			</view>
			<view class="mt-4 text-center" @tap="resetForm">
				<text class="text-gray-900 text-sm font-medium">继续报名</text>
			</view>
		</view>
	</view>
	<!-- 学校搜索弹窗 -->
	<view v-if="schoolPickerVisible" class="school-picker-mask" @tap="schoolPickerVisible=false">
		<view class="school-picker-panel" @tap.stop>
			<view class="flex items-center justify-between px-4 pt-4 pb-3">
				<text class="text-gray-800 font-bold text-base">选择学校</text>
				<text class="text-blue-500 text-sm" @tap="schoolPickerVisible=false">关闭</text>
			</view>
			<view class="px-4 pb-3">
				<input
					class="school-search-input"
					placeholder="搜索学校名称"
					v-model="schoolSearchKeyword"
					:focus="schoolPickerVisible"
				/>
			</view>
			<scroll-view scroll-y class="school-picker-list">
				<view v-if="filteredSchoolNames.length === 0" class="text-center py-8">
					<text class="text-gray-400 text-sm">未找到匹配学校</text>
				</view>
				<view
					v-for="name in filteredSchoolNames"
					:key="name"
					class="school-picker-item"
					:class="form.school === name ? 'school-picker-item-active' : ''"
					@tap="selectSchool(name)"
				>
					<text :class="form.school === name ? 'text-blue-600 font-medium' : 'text-gray-800'" class="text-sm">{{ name }}</text>
				</view>
			</scroll-view>
		</view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
	data() {
		return {
			form: {
				name: '',
				gender: 'male',
				// clothes_size: '',
				school: '',
				phone: '',
				id_card: '',
				optional_events: [],
				is_sports_talent: false,
			},
			genderOptions: [
				{ label: '男', value: 'male' },
				{ label: '女', value: 'female' }
			],
			genderIndex: 0,
			sizeOptions: [
				{ label: 'S', value: 'S' },
				{ label: 'M', value: 'M' },
				{ label: 'L', value: 'L' },
				{ label: 'XL', value: 'XL' },
				{ label: '2XL', value: '2XL' }
			],
			sizeIndex: 0,
			schoolOptions: [],
			schoolIndex: 0,
			schoolPickerVisible: false,
			schoolSearchKeyword: '',
			requiredEvents: [],
			optionalEvents: [],
			submitting: false,
			result: null
		};
	},
	computed: {
		requiredEventName() {
			if (!this.requiredEvents.length) return '';
			if (this.requiredEvents.length === 1) return this.requiredEvents[0];
			const femaleMatch = this.requiredEvents.find(name => String(name).includes('800'));
			const maleMatch = this.requiredEvents.find(name => String(name).includes('1000'));
			if (this.form.gender === 'female') return femaleMatch || this.requiredEvents[0];
			return maleMatch || this.requiredEvents[0];
		},
		schoolNames() {
			return this.schoolOptions.map(s => s.name);
		},
		filteredSchoolNames() {
			const kw = (this.schoolSearchKeyword || '').trim();
			if (!kw) return this.schoolNames;
			return this.schoolNames.filter(n => n.includes(kw));
		},
		allSelectedText() {
			const items = [this.requiredEventName, ...this.form.optional_events].filter(Boolean);
			return items.join('、');
		}
	},
	onLoad() {
		this.loadEvents();
		this.loadSchools();
	},
	methods: {
		async loadEvents() {
			try {
				const db = uniCloud.database();
				const res = await db.collection('sign-events').where({ status: 'active' }).orderBy('sort_order', 'asc').get();
				const rows = res.result.data || [];
				this.requiredEvents = rows.filter(e => !!e.is_required).map(e => e.name).filter(Boolean);
				this.optionalEvents = rows.filter(e => !e.is_required).map(e => e.name).filter(Boolean);
				this.form.optional_events = (this.form.optional_events || []).filter(name => this.optionalEvents.includes(name));
			} catch (e) {
				this.requiredEvents = [];
				this.optionalEvents = [];
				console.log('加载项目列表失败');
			}
		},
		async loadSchools() {
			try {
				const db = uniCloud.database();
				const res = await db.collection('sign-schools').where({ status: 'active' }).orderBy('sort_order', 'asc').get();
				this.schoolOptions = res.result.data || [];
			} catch (e) {
				console.log('加载学校列表跳过');
			}
		},
		onGenderChange(e) {
			this.genderIndex = e.detail.value;
			this.form.gender = this.genderOptions[this.genderIndex].value;
		},
		// onSizeChange(e) {
		// 	this.sizeIndex = e.detail.value;
		// 	this.form.clothes_size = this.sizeOptions[this.sizeIndex].value;
		// },
		onSchoolChange(e) {
			this.schoolIndex = e.detail.value;
			this.form.school = this.schoolNames[this.schoolIndex] || '';
		},
		openSchoolPicker() {
			this.schoolSearchKeyword = '';
			this.schoolPickerVisible = true;
		},
		selectSchool(name) {
			this.form.school = name;
			this.schoolPickerVisible = false;
		},
		toggleOptionalEvent(item) {
			const idx = this.form.optional_events.indexOf(item);
			if (idx > -1) {
				this.form.optional_events.splice(idx, 1);
			} else {
				if (this.form.optional_events.length >= 2) {
					uni.showToast({ title: '选考项目最多选择2项', icon: 'none' });
					return;
				}
				this.form.optional_events.push(item);
			}
		},
		async submitRegister() {
			if (this.submitting) return;
			if (!this.requiredEventName) {
				uni.showToast({ title: '未加载到必考项目，请稍后重试', icon: 'none' });
				return;
			}
			const phone = String(this.form.phone || '').replace(/\D/g, '');
			this.form.phone = phone;
			const idCard = String(this.form.id_card || '').trim().toUpperCase();
			this.form.id_card = idCard;

			if (!this.form.name.trim()) {
				uni.showToast({ title: '请输入姓名', icon: 'none' });
				return;
			}
			if (!this.form.school.trim()) {
				uni.showToast({ title: '请输入学校', icon: 'none' });
				return;
			}
			// if (!this.form.clothes_size) {
			// 	uni.showToast({ title: '请选择衣服尺码', icon: 'none' });
			// 	return;
			// }
			if (!/^1[3-9]\d{9}$/.test(phone)) {
				uni.showToast({ title: '请输入正确的手机号', icon: 'none' });
				return;
			}
			if (idCard.length !== 18) {
				uni.showToast({ title: '请输入18位身份证号', icon: 'none' });
				return;
			}

			this.submitting = true;
			const allEvents = [this.requiredEventName, ...this.form.optional_events];
			const eventName = allEvents.join('、');

			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'manualRegister',
						openid: userStore.openid,
						name: this.form.name,
						gender: this.form.gender,
						// clothes_size: this.form.clothes_size,
						school: this.form.school,
						phone,
						id_card: idCard,
						required_event: this.requiredEventName,
						optional_events: this.form.optional_events,
						event_name: eventName,
						is_sports_talent: this.form.is_sports_talent,
					}
				});

				if (res.result.code === 200) {
					uni.showToast({ title: '报名成功', icon: 'success' });
					this.resetForm();
				} else {
					uni.showToast({ title: res.result.message, icon: 'none' });
				}
			} catch (e) {
				console.error(e);
				uni.showToast({ title: '报名失败', icon: 'none' });
			}
			this.submitting = false;
		},
		resetForm() {
			this.form = {
				name: '',
				gender: 'male',
				// clothes_size: '',
				school: '',
				phone: '',
				id_card: '',
				optional_events: [],
				is_sports_talent: false,
			};
			this.genderIndex = 0;
			this.sizeIndex = 0;
			this.result = null;
		}
	}
};
</script>

<style>
.form-row {
	display: flex;
	align-items: center;
	padding: 28rpx 32rpx;
	border-bottom: 1rpx solid #f3f4f6;
}
.form-row:last-child {
	border-bottom: none;
}
.form-label {
	width: 160rpx;
	font-size: 28rpx;
	color: #374151;
	flex-shrink: 0;
}
.form-control {
	flex: 1;
}
.form-input {
	flex: 1;
	font-size: 28rpx;
	color: #111827;
	text-align: right;
}
.form-picker-wrap {
	display: block;
	width: 100%;
}
.form-picker {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: flex-end;
}
.school-picker-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: rgba(0, 0, 0, 0.5);
	z-index: 999;
}
.school-picker-panel {
	position: absolute;
	bottom: 0;
	left: 0;
	right: 0;
	background: #fff;
	border-radius: 24rpx 24rpx 0 0;
}
.school-search-input {
	width: 100%;
	height: 72rpx;
	line-height: 72rpx;
	background: #f3f4f6;
	border-radius: 12rpx;
	padding: 0 24rpx;
	font-size: 28rpx;
	color: #111827;
	box-sizing: border-box;
}
.school-picker-list {
	height: 700rpx;
}
.school-picker-item {
	padding: 28rpx 32rpx;
	border-bottom: 1rpx solid #f9fafb;
}
.school-picker-item-active {
	background: #eff6ff;
}
</style>
