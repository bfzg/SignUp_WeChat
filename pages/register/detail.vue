<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 顶部轮播图（和首页一样） -->
    <view class="px-3 pt-3">
      <BannerSwiper :banners="topBanners" />
    </view>

    <!-- 赛事信息卡片 -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4">
      <text class="block text-gray-900 text-lg font-bold mb-3">
        {{ eventTitle }}
      </text>

      <view class="flex items-start py-2" v-if="eventLocation">
        <text class="iconfont icon-location text-sm mr-2 mt-1"></text>
        <view>
          <text class="text-gray-600 text-sm block">{{ eventLocation }}</text>
        </view>
      </view>

      <view class="flex items-center py-2" v-if="eventDate">
        <text class="iconfont icon-time-circle text-sm mr-2"></text>
        <text class="text-blue-600 text-sm font-medium">
          比赛时间 {{ eventDate }}
        </text>
      </view>

      <view class="flex items-center py-2">
        <text class="iconfont icon-tags text-sm mr-2"></text>
        <text class="text-sm" :class="statusClass">{{ statusText }}</text>
      </view>

      <view class="flex items-center py-2" v-if="contactName">
        <text class="iconfont icon-user text-sm mr-2"></text>
        <text class="text-gray-600 text-sm">联系人 {{ contactName }}</text>
        <text v-if="contactPhone" class="text-sm ml-2" @tap="callPhone">
          {{ contactPhone }}
        </text>
      </view>
    </view>

    <!-- 报名倒计时 + 立即报名 -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4">
      <view class="flex items-center justify-between">
        <view class="flex-1">
          <view class="flex flex-col items-start">
            <text class="block text-gray-600 text-sm mb-2">报名截止还有</text>
            <CountDown
              :deadline="registrationDeadline"
              @finished="onDeadlineFinished"
            />
          </view>
        </view>
        <view
          class="ml-4 rounded-full px-6 py-3"
          :class="isDeadlineFinished ? 'bg-gray-300' : 'bg-blue-500'"
          @tap="goRegister"
        >
          <text class="text-white text-sm font-bold">立即报名</text>
        </view>
      </view>
    </view>
    <view class="h-6"></view>
  </view>
</template>

<script>
import BannerSwiper from '@/components/BannerSwiper.vue';
import CountDown from '@/components/CountDown.vue';

export default {
  components: { BannerSwiper, CountDown },
  data() {
    return {
      topBanners: [],
      registrationDeadline: '',
      isDeadlineFinished: false,
      eventTitle: '',
      eventLocation: '',
      eventDate: '',
      contactName: '',
      contactPhone: '',
    };
  },
  computed: {
    statusText() {
      if (this.isDeadlineFinished) return '报名已截止';
      return '报名中';
    },
    statusClass() {
      if (this.isDeadlineFinished) return 'text-red-500 font-medium';
      return 'text-green-600 font-medium';
    },
  },
  onLoad() {
    this.loadBanners();
    this.loadSettings();
  },
  methods: {
    async loadBanners() {
      try {
        const db = uniCloud.database();
        const topRes = await db
          .collection('sign-banners')
          .where({ position: 'top', status: 'active' })
          .orderBy('sort_order', 'asc')
          .get();
        let list = (topRes.result.data || []).map((b) => ({
          ...b,
          image_temp_url: '',
        }));

        const cloudFiles = list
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
          list = list.map((b) => ({
            ...b,
            image_temp_url: map.get(b.image_url) || '',
          }));
        }
        this.topBanners = list;
      } catch (e) {
        console.log('加载轮播图跳过');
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
            case 'event_title':
              this.eventTitle = item.value;
              break;
            case 'event_location':
              this.eventLocation = item.value;
              break;
            case 'event_date':
              this.eventDate = item.value;
              break;
            case 'contact_name':
              this.contactName = item.value;
              break;
            case 'contact_phone':
              this.contactPhone = item.value;
              break;
          }
        });
      } catch (e) {
        console.log('加载配置跳过');
      }
    },
    callPhone() {
      if (this.contactPhone) {
        uni.makePhoneCall({ phoneNumber: this.contactPhone });
      }
    },
    goRegister() {
      if (this.isDeadlineFinished) {
        uni.showToast({ title: '报名已截止', icon: 'none' });
        return;
      }
      uni.navigateTo({ url: '/pages/register/register' });
    },
    onDeadlineFinished() {
      this.isDeadlineFinished = true;
    },
  },
};
</script>

<style></style>
