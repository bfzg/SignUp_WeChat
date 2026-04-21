<template>
  <view class="min-h-screen bg-gray-50">
    <view class="bg-white p-3 flex items-center">
      <view class="flex-1">
        <view class="text-gray-800 font-bold text-base">参赛须知图片</view>
        <view class="text-xs text-gray-500 mb-3" v-if="images.length > 1">
          长按卡片区域并拖动可调整展示顺序
        </view>
      </view>
      <view class="bg-blue-500 rounded-lg py-2 px-4" @tap="addImage">
        <text class="text-white text-sm">+ 上传图片</text>
      </view>
    </view>

    <view class="pt-16 pb-6 px-3">
      <view v-if="loading" class="text-center py-8">
        <text class="text-gray-400 text-sm">加载中...</text>
      </view>
      <view v-else-if="images.length === 0" class="text-center py-8">
        <text class="text-gray-400 text-sm">暂无图片，点击上方按钮上传</text>
      </view>

      <view class="relative" :style="{ height: containerHeight + 'px' }">
        <view
          v-for="(item, index) in images"
          :key="item._id"
          class="absolute w-full transition-all duration-200 ease-in-out"
          :class="{ 'z-50 opacity-90 shadow-xl': draggingIndex === index }"
          :style="{
            top: (draggingIndex === index ? dragY : item.top) + 'px',
            height: itemHeight + 'px',
            transitionDuration: draggingIndex === index ? '0ms' : '300ms',
          }"
        >
          <view
            class="bg-white rounded-xl overflow-hidden shadow-sm p-2"
            :style="{ height: itemHeight - 8 + 'px' }"
            @longpress="onLongPress(index, $event)"
            @touchstart="onTouchStart($event)"
            @touchmove="onTouchMove($event)"
            @touchend="onTouchEnd"
            @touchcancel="onTouchEnd"
          >
            <view class="h-full flex flex-col">
              <view class="flex-1">
                <image
                  class="w-full h-full rounded bg-gray-100"
                  :src="item.image_temp_url || item.image_url"
                  mode="aspectFill"
                  @tap.stop="previewImage(item.image_temp_url || item.image_url)"
                />
              </view>

              <view class="mt-1 pt-1 border-t border-gray-100 flex items-center justify-between">
                <view class="flex items-center">
                  <text class="text-blue-600 text-xs mr-3" @tap.stop="previewImage(item.image_temp_url || item.image_url)">预览</text>
                  <text class="text-orange-600 text-xs mr-3" @tap.stop="toggleStatus(item)">{{ item.status === 'active' ? '隐藏' : '显示' }}</text>
                  <text class="text-red-500 text-xs" @tap.stop="deleteImage(item)">删除</text>
                </view>
              </view>
            </view>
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
      loading: false,
      itemHeight: 176, // 缩小卡片间距
      draggingIndex: -1,
      dragY: 0,
      startY: 0,
      startTop: 0,
      touchStartY: 0,
    };
  },
  computed: {
    containerHeight() {
      return this.images.length * this.itemHeight;
    },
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
            action: 'listNoticeImages',
            openid: userStore.openid,
          },
        });
        if (res.result.code === 200) {
          let list = (res.result.data || []).map((b, i) => ({
            ...b,
            image_temp_url: '',
            top: i * this.itemHeight,
          }));
          const cloudFiles = list
            .map((b) => b.image_url)
            .filter(
              (u) => typeof u === 'string' && u.indexOf('cloud://') === 0
            );
          if (cloudFiles.length > 0) {
            try {
              const tempRes = await uniCloud.getTempFileURL({
                fileList: cloudFiles,
              });
              const map = new Map();
              (tempRes.fileList || []).forEach((item) => {
                if (item && item.fileID && item.tempFileURL)
                  map.set(item.fileID, item.tempFileURL);
              });
              list = list.map((b) => ({
                ...b,
                image_temp_url: map.get(b.image_url) || '',
              }));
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
        count: 9,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: async (res) => {
          uni.showLoading({ title: '上传中...' });
          const userStore = useUserStore();
          try {
            for (let i = 0; i < res.tempFilePaths.length; i++) {
              const filePath = res.tempFilePaths[i];
              const uploadRes = await uniCloud.uploadFile({
                filePath,
                cloudPath: `notice-images/notice_${Date.now()}_${i}.jpg`,
              });
              const imageUrl = uploadRes.fileID;
              await uniCloud.callFunction({
                name: 'sign-admin',
                data: {
                  action: 'addNoticeImage',
                  openid: userStore.openid,
                  image_url: imageUrl,
                  sort_order: this.images.length + i,
                },
              });
            }
            uni.hideLoading();
            uni.showToast({ title: '上传成功', icon: 'success' });
            this.loadImages();
          } catch (e) {
            uni.hideLoading();
            console.error(e);
            uni.showToast({ title: '上传失败', icon: 'none' });
          }
        },
      });
    },
    previewImage(url) {
      uni.previewImage({
        urls: this.images.map((b) => b.image_temp_url || b.image_url),
        current: url,
      });
    },
    async toggleStatus(item) {
      const newStatus = item.status === 'active' ? 'disabled' : 'active';
      try {
        const userStore = useUserStore();
        await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'updateNoticeImage',
            openid: userStore.openid,
            image_id: item._id,
            status: newStatus,
          },
        });
        item.status = newStatus;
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
                action: 'deleteNoticeImage',
                openid: userStore.openid,
                image_id: item._id,
              },
            });
            if (result.result.code === 200) {
              uni.showToast({ title: '删除成功', icon: 'success' });
              this.loadImages();
            }
          } catch (e) {
            console.error(e);
            uni.showToast({ title: '删除失败', icon: 'none' });
          }
        },
      });
    },

    // 拖拽相关
    onTouchStart(e) {
      this.touchStartY = e.touches[0].pageY;
    },
    onLongPress(index, e) {
      this.draggingIndex = index;
      this.startY = this.touchStartY;
      this.startTop = this.images[index].top;
      this.dragY = this.startTop;
      // 震动反馈
      // #ifdef APP-PLUS || MP-WEIXIN || MP-ALIPAY
      uni.vibrateShort();
      // #endif
    },
    onTouchMove(e) {
      if (this.draggingIndex === -1) return;
      const currentY = e.touches[0].pageY;
      const deltaY = currentY - this.startY;
      this.dragY = this.startTop + deltaY;

      // 计算当前所在的位置索引
      let targetIndex = Math.round(this.dragY / this.itemHeight);
      if (targetIndex < 0) targetIndex = 0;
      if (targetIndex >= this.images.length)
        targetIndex = this.images.length - 1;

      // 动态更新其他卡片的位置
      if (targetIndex !== this.draggingIndex) {
        const item = this.images.splice(this.draggingIndex, 1)[0];
        this.images.splice(targetIndex, 0, item);
        this.draggingIndex = targetIndex;

        this.startTop = targetIndex * this.itemHeight;
        this.startY = currentY;

        this.images.forEach((img, i) => {
          if (i !== this.draggingIndex) {
            img.top = i * this.itemHeight;
          }
        });
      }
    },
    onTouchEnd() {
      if (this.draggingIndex === -1) return;
      this.images.forEach((img, i) => {
        img.top = i * this.itemHeight;
      });
      this.draggingIndex = -1;
      this.saveSortOrder();
    },
    async saveSortOrder() {
      try {
        const userStore = useUserStore();
        const ordered_ids = this.images.map((img) => img._id);
        await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'reorderNoticeImages',
            openid: userStore.openid,
            ordered_ids,
          },
        });
      } catch (e) {
        console.error('保存排序失败', e);
      }
    },
  },
};
</script>

<style>
/* 阻止页面在拖拽时滚动 */
</style>
