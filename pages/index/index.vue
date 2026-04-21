<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 顶部轮播图 -->
    <view class="px-3 pt-3">
      <BannerSwiper :banners="topBanners" />
    </view>

    <!-- 报名倒计时 -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4">
      <text class="block text-center text-gray-600 text-sm mb-2">
        报名截止还有
      </text>
      <CountDown
        :deadline="registrationDeadline"
        @finished="onDeadlineFinished"
      />
    </view>

    <!-- 功能按钮第一排：立即报名、报名查询、查询成绩 -->
    <view class="mx-3 mt-3 flex justify-between">
      <view
        class="flex-1 bg-white rounded-xl p-4 mr-2 flex flex-col items-center"
        @tap="goRegister"
      >
        <view
          class="flex items-center justify-center mb-2"
          style="width: 72rpx; height: 72rpx"
        >
          <text
            class="iconfont icon-edit"
            style="font-size: 56rpx; color: #111827"
          ></text>
        </view>
        <text class="text-sm font-medium text-gray-800">立即报名</text>
      </view>
      <view
        class="flex-1 bg-white rounded-xl p-4 mx-1 flex flex-col items-center"
        @tap="goQuery"
      >
        <view
          class="flex items-center justify-center mb-2"
          style="width: 72rpx; height: 72rpx"
        >
          <text
            class="iconfont icon-search"
            style="font-size: 56rpx; color: #111827"
          ></text>
        </view>
        <text class="text-sm font-medium text-gray-800">报名查询</text>
      </view>
      <view
        class="flex-1 bg-white rounded-xl p-4 ml-2 flex flex-col items-center"
        @tap="goScore"
      >
        <view
          class="flex items-center justify-center mb-2"
          style="width: 72rpx; height: 72rpx"
        >
          <text
            class="iconfont icon-trophy"
            style="font-size: 56rpx; color: #111827"
          ></text>
        </view>
        <text class="text-sm font-medium text-gray-800">查询成绩</text>
      </view>
    </view>

    <!-- 功能按钮第二排：管理员入口（仅管理员可见） -->
    <view v-if="isAdmin" class="mx-3 mt-3 flex">
      <view
        class="flex-1 bg-white rounded-xl p-4 flex flex-col items-center"
        @tap="goAdmin"
      >
        <view
          class="flex items-center justify-center mb-2"
          style="width: 72rpx; height: 72rpx"
        >
          <text
            class="iconfont icon-setting"
            style="font-size: 56rpx; color: #111827"
          ></text>
        </view>
        <text class="text-sm font-medium text-gray-800">管理后台</text>
      </view>
    </view>

    <!-- 赛事信息（图片展示） -->
    <view
      class="mx-3 mt-3 bg-white rounded-xl p-4"
      v-if="eventImages.length > 0"
    >
      <text
        class="block text-center text-gray-800 font-bold text-base mb-3 border-b border-gray-100 pb-3"
      >
        赛事信息
      </text>
      <view>
        <image
          v-for="(img, index) in eventImages"
          :key="img._id"
          class="w-full rounded-lg"
          :class="index < eventImages.length - 1 ? 'mb-2' : ''"
          :src="img.image_temp_url || img.image_url"
          mode="widthFix"
          @tap="previewEventImage(index)"
        />
      </view>
    </view>

    <!-- 底部轮播图 -->
    <view class="px-3 py-3" v-if="bottomBanners.length > 0">
      <BannerSwiper :banners="bottomBanners" height="400rpx" />
    </view>

    <!-- 底部安全区 -->
    <view class="h-4"></view>
  </view>
</template>

<script>
import BannerSwiper from '@/components/BannerSwiper.vue';
import CountDown from '@/components/CountDown.vue';
import { useUserStore } from '@/services/store/user.js';

export default {
  components: { BannerSwiper, CountDown },
  data() {
    return {
      topBanners: [],
      bottomBanners: [],
      registrationDeadline: '',
      eventImages: [],
      isDeadlineFinished: false,
      isAdmin: false,
    };
  },
  onLoad() {
    this.silentLogin();
    this.loadBanners();
    this.loadSettings();
    this.loadEventImages();
  },
  methods: {
    async silentLogin() {
      const userStore = useUserStore();
      // 每次进入首页都重新登录，确保 sign-users 表有记录且 openid 有效
      try {
        await userStore.login();
      } catch (e) {
        console.log('静默登录失败:', e);
      }
      // 检查管理员身份
      if (userStore.isLoggedIn) {
        this.isAdmin = await userStore.checkAdmin();
      }
    },
    async loadBanners() {
      try {
        const db = uniCloud.database();
        const topRes = await db
          .collection('sign-banners')
          .where({ position: 'top', status: 'active' })
          .orderBy('sort_order', 'asc')
          .get();
        let topList = (topRes.result.data || []).map((b) => ({
          ...b,
          image_temp_url: '',
        }));

        const bottomRes = await db
          .collection('sign-banners')
          .where({ position: 'bottom', status: 'active' })
          .orderBy('sort_order', 'asc')
          .get();
        let bottomList = (bottomRes.result.data || []).map((b) => ({
          ...b,
          image_temp_url: '',
        }));

        // 合并所有 cloud:// 地址，统一获取临时链接后再赋值
        const allBanners = [...topList, ...bottomList];
        const cloudFiles = allBanners
          .map((b) => b.image_url)
          .filter((u) => typeof u === 'string' && u.indexOf('cloud://') === 0);
        if (cloudFiles.length > 0) {
          const tempRes = await uniCloud.getTempFileURL({
            fileList: cloudFiles,
          });
          const map = new Map();
          (tempRes.fileList || []).forEach((item) => {
            if (item && item.fileID && item.tempFileURL)
              map.set(item.fileID, item.tempFileURL);
          });
          topList = topList.map((b) => ({
            ...b,
            image_temp_url: map.get(b.image_url) || '',
          }));
          bottomList = bottomList.map((b) => ({
            ...b,
            image_temp_url: map.get(b.image_url) || '',
          }));
        }
        this.topBanners = topList;
        this.bottomBanners = bottomList;
      } catch (e) {
        console.log('加载轮播图跳过（集合可能未创建）');
      }
    },
    async loadSettings() {
      try {
        const db = uniCloud.database();
        const res = await db.collection('sign-settings').get();
        const settings = res.result.data || [];
        settings.forEach((item) => {
          switch (item.key) {
            case 'registration_deadline':
              this.registrationDeadline = item.value;
              break;
          }
        });
      } catch (e) {
        console.log('加载配置跳过（集合可能未创建）');
      }
    },
    async loadEventImages() {
      try {
        const db = uniCloud.database();
        const res = await db
          .collection('sign-event-images')
          .where({ status: 'active' })
          .orderBy('sort_order', 'asc')
          .get();
        const list = res.result.data || [];
        // 获取临时访问链接
        const fileList = list
          .map((b) => b.image_url)
          .filter((u) => typeof u === 'string' && u.indexOf('cloud://') === 0);
        if (fileList.length > 0) {
          const tempRes = await uniCloud.getTempFileURL({ fileList });
          const map = new Map();
          (tempRes.fileList || []).forEach((item) => {
            if (item && item.fileID && item.tempFileURL)
              map.set(item.fileID, item.tempFileURL);
          });
          this.eventImages = list.map((b) => ({
            ...b,
            image_temp_url: map.get(b.image_url) || '',
          }));
        } else {
          this.eventImages = list;
        }
      } catch (e) {
        console.log('加载赛事信息图片跳过（集合可能未创建）');
      }
    },
    previewEventImage(index) {
      const urls = this.eventImages.map(
        (img) => img.image_temp_url || img.image_url
      );
      uni.previewImage({ urls, current: urls[index] });
    },
    async goRegister() {
      if (this.isDeadlineFinished) {
        uni.showToast({ title: '报名已截止', icon: 'none' });
        return;
      }
      const userStore = useUserStore();
      if (!userStore.isLoggedIn) {
        try {
          await userStore.login();
        } catch (e) {
          uni.showToast({ title: '登录失败，请重试', icon: 'none' });
          return;
        }
      }
      uni.navigateTo({ url: '/pages/register/confirm' });
    },
    async goQuery() {
      const userStore = useUserStore();
      if (!userStore.isLoggedIn) {
        try {
          await userStore.login();
        } catch (e) {
          uni.showToast({ title: '登录失败，请重试', icon: 'none' });
          return;
        }
      }
      uni.navigateTo({ url: '/pages/register/result?mode=list' });
    },
    async goScore() {
      const userStore = useUserStore();
      if (!userStore.isLoggedIn) {
        try {
          await userStore.login();
        } catch (e) {
          uni.showToast({ title: '登录失败，请重试', icon: 'none' });
          return;
        }
      }
      uni.navigateTo({ url: '/pages/score/score' });
    },
    goAdmin() {
      uni.navigateTo({ url: '/pages/admin/index' });
    },
    onDeadlineFinished() {
      this.isDeadlineFinished = true;
    },
  },
};
</script>

<style></style>
