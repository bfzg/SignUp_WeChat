<template>
	<view class="min-h-screen bg-gray-50">
		<!-- 顶部操作栏 -->
		<view class="bg-white p-3 flex items-center">
			<text class="flex-1 text-gray-800 font-bold text-base">赛事信息图片</text>
			<view class="bg-blue-500 rounded-lg px-4 py-2" @tap="addImage">
				<text class="text-white text-sm">+ 上传图片</text>
			</view>
		</view>

		<!-- 图片列表 -->
		<view class="px-3 mt-3">
			<view v-if="loading" class="text-center py-8">
				<text class="text-gray-400 text-sm">加载中...</text>
			</view>
			<view v-else-if="images.length === 0" class="text-center py-8">
				<text class="text-gray-400 text-sm">暂无图片，点击上方按钮上传</text>
			</view>
			<view
				v-for="(item, index) in images"
				:key="item._id"
				class="bg-white rounded-xl overflow-hidden mb-3"
			>
				<image
					class="w-full"
					:src="item.image_temp_url || item.image_url"
					mode="widthFix"
					@tap="previewImage(item.image_temp_url || item.image_url)"
				/>
				<view class="p-3 flex items-center">
					<text class="text-gray-500 text-xs flex-1">
						排序: {{ item.sort_order || 0 }}
						· {{ item.status === 'active' ? '显示中' : '已隐藏' }}
					</text>
					<view class="mr-3" @tap="editSortOrder(item)">
						<text class="text-blue-600 text-xs">排序</text>
					</view>
					<view class="mr-3" @tap="toggleStatus(item)">
						<text class="text-orange-600 text-xs">{{ item.status === 'active' ? '隐藏' : '显示' }}</text>
					</view>
					<view @tap="deleteImage(item)">
						<text class="text-red-500 text-xs">删除</text>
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
			images: [],
			loading: false
		};
	},
	onLoad() {
		this.loadImages();
	},
	methods: {
		async loadImages() {
			this.loading = true;
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'listEventImages',
						openid: userStore.openid
					}
				});
				if (res.result.code === 200) {
					let list = (res.result.data || []).map(b => ({ ...b, image_temp_url: '' }));
					const cloudFiles = list
						.map(b => b.image_url)
						.filter(u => typeof u === 'string' && u.indexOf('cloud://') === 0);
					if (cloudFiles.length > 0) {
						try {
							const tempRes = await uniCloud.getTempFileURL({ fileList: cloudFiles });
							const map = new Map();
							(tempRes.fileList || []).forEach(item => {
								if (item && item.fileID && item.tempFileURL) map.set(item.fileID, item.tempFileURL);
							});
							list = list.map(b => ({ ...b, image_temp_url: map.get(b.image_url) || '' }));
						} catch (e) {
							console.error('getTempFileURL error:', e);
						}
					}
					this.images = list;
				}
			} catch (e) {
				console.error(e);
				uni.showToast({ title: '加载失败', icon: 'none' });
			}
			this.loading = false;
		},
		addImage() {
			uni.chooseImage({
				count: 1,
				sizeType: ['compressed'],
				sourceType: ['album', 'camera'],
				success: async (res) => {
					const filePath = res.tempFilePaths[0];
					uni.showLoading({ title: '上传中...' });
					try {
						const uploadRes = await uniCloud.uploadFile({
							filePath,
							cloudPath: `event-images/event_${Date.now()}.jpg`
						});
						const imageUrl = uploadRes.fileID;

						const userStore = useUserStore();
						const addRes = await uniCloud.callFunction({
							name: 'sign-admin',
							data: {
								action: 'addEventImage',
								openid: userStore.openid,
								image_url: imageUrl,
								sort_order: this.images.length
							}
						});
						uni.hideLoading();

						if (addRes.result.code === 200) {
							uni.showToast({ title: '上传成功', icon: 'success' });
							this.loadImages();
						} else {
							uni.showToast({ title: addRes.result.message, icon: 'none' });
						}
					} catch (e) {
						uni.hideLoading();
						console.error(e);
						uni.showToast({ title: '上传失败', icon: 'none' });
					}
				}
			});
		},
		previewImage(url) {
			uni.previewImage({
				urls: this.images.map(b => b.image_temp_url || b.image_url),
				current: url
			});
		},
		editSortOrder(item) {
			uni.showModal({
				title: '设置排序',
				editable: true,
				placeholderText: '输入排序数字（越小越靠前）',
				content: String(item.sort_order || 0),
				success: async (res) => {
					if (!res.confirm) return;
					const sortOrder = parseInt(res.content) || 0;
					try {
						const userStore = useUserStore();
						await uniCloud.callFunction({
							name: 'sign-admin',
							data: {
								action: 'updateEventImage',
								openid: userStore.openid,
								image_id: item._id,
								sort_order: sortOrder
							}
						});
						uni.showToast({ title: '更新成功', icon: 'success' });
						this.loadImages();
					} catch (e) {
						console.error(e);
					}
				}
			});
		},
		async toggleStatus(item) {
			const newStatus = item.status === 'active' ? 'disabled' : 'active';
			try {
				const userStore = useUserStore();
				await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'updateEventImage',
						openid: userStore.openid,
						image_id: item._id,
						status: newStatus
					}
				});
				uni.showToast({ title: '操作成功', icon: 'success' });
				this.loadImages();
			} catch (e) {
				console.error(e);
			}
		},
		deleteImage(item) {
			uni.showModal({
				title: '确认删除',
				content: '确定删除这张图片？',
				success: async (res) => {
					if (!res.confirm) return;
					try {
						const userStore = useUserStore();
						const result = await uniCloud.callFunction({
							name: 'sign-admin',
							data: {
								action: 'deleteEventImage',
								openid: userStore.openid,
								image_id: item._id
							}
						});
						if (result.result.code === 200) {
							uni.showToast({ title: '删除成功', icon: 'success' });
							this.loadImages();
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
</style>
