<template>
  <view class="min-h-screen">
    <!-- 比赛说明图片 -->
    <view class="mx-3 mt-3" v-if="images.length > 0">
      <view v-for="(img, index) in images" :key="index" class="mb-1">
        <image
          class="w-full rounded-xl"
          :src="img"
          mode="widthFix"
          @tap="previewImage(img)"
        />
      </view>
    </view>
    <view class="mx-3 mt-3" v-else>
      <view class="text-center py-8">
        <text class="text-gray-400 text-sm">加载中...</text>
      </view>
    </view>

    <!-- 同意勾选 -->
    <view class="mx-3 mt-4 flex items-center" @tap="agreed = !agreed">
      <view
        class="flex items-center justify-center rounded-full border"
        style="width: 40rpx; height: 40rpx"
        :class="agreed ? 'bg-blue-500 border-blue-500' : 'bg-gray-200 border-gray-300'"
      >
        <text v-if="agreed" class="text-white text-xs">✓</text>
      </view>
      <text class="text-gray-700 text-sm ml-2">我已阅读并同意以上参赛须知</text>
    </view>

    <!-- 确定按钮（5秒倒计时） -->
    <view class="mx-3 mt-4 mb-6">
      <button
        class="w-full rounded-xl py-3 text-base font-medium"
        :class="canConfirm ? 'bg-blue-500 text-white' : 'bg-gray-300 text-gray-500'"
        :disabled="!canConfirm"
        @tap="handleConfirm"
      >
        {{ btnText }}
      </button>
    </view>

    <!-- 占位符 增加高度 -->
    <view class="h-20"></view>

  </view>
</template>

<script>
export default {
  data() {
    return {
      countdown: 5,
      agreed: false,
      timer: null,
      images: []
    };
  },
  computed: {
    canConfirm() {
      return this.countdown <= 0 && this.agreed;
    },
    btnText() {
      if (this.countdown > 0) {
        return `请阅读参赛须知（${this.countdown}s）`;
      }
      return '确定';
    }
  },
  onLoad() {
    this.startCountdown();
    this.loadImages();
  },
  onUnload() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },
  methods: {
    startCountdown() {
      this.countdown = 5;
      this.timer = setInterval(() => {
        this.countdown--;
        if (this.countdown <= 0) {
          clearInterval(this.timer);
          this.timer = null;
        }
      }, 1000);
    },
    async loadImages() {
      try {
        const res = await uniCloud.callFunction({
          name: 'sign-register',
          data: { action: 'listNoticeImages' }
        });
        if (res.result.code === 200 && res.result.data && res.result.data.length > 0) {
          let urls = res.result.data
            .map(item => item.image_url)
            .filter(Boolean);

          const cloudFiles = urls.filter(
            u => typeof u === 'string' && u.indexOf('cloud://') === 0
          );

          if (cloudFiles.length > 0) {
            try {
              const tempRes = await uniCloud.getTempFileURL({ fileList: cloudFiles });
              const tempMap = new Map();
              (tempRes.fileList || []).forEach(file => {
                if (file && file.fileID && file.tempFileURL) {
                  tempMap.set(file.fileID, file.tempFileURL);
                }
              });
              urls = urls.map(u => tempMap.get(u) || u);
            } catch (e) {
              console.error('获取参赛须知临时链接失败:', e);
            }
          }

          this.images = urls;
        } else {
          this.images = ['https://env-00jxu1ytdn0v.normal.cloudstatic.cn/image/race-notice.png'];
        }
      } catch (e) {
        console.error('加载参赛须知图片失败:', e);
        this.images = ['https://env-00jxu1ytdn0v.normal.cloudstatic.cn/image/race-notice.png'];
      }
    },
    previewImage(url) {
      uni.previewImage({
        urls: this.images,
        current: url
      });
    },
    handleConfirm() {
      if (!this.canConfirm) return;
      uni.removeStorageSync('register_commitment_signatures');
      uni.redirectTo({
        url: '/pages/register/promise-personal'
      });
    }
  }
};
</script>

<style></style>
