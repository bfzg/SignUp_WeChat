<template>
  <view class="min-h-screen bg-gray-50">
    <view v-if="loading" class="text-center py-8">
      <text class="text-gray-400 text-sm">加载中...</text>
    </view>

    <view v-else class="px-3 mt-3">
      <!-- 比赛名称 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">比赛名称</text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="请输入比赛名称"
          v-model="form.event_title"
        />
      </view>

      <!-- 比赛地点 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">比赛地点</text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="请输入比赛地点"
          v-model="form.event_location"
        />
      </view>

      <!-- 比赛时间 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">比赛时间</text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="如：2026年4月19日 上午8:00"
          v-model="form.event_date"
        />
      </view>

      <!-- 报名截止时间 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">
          报名截止时间
        </text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="如：2026-04-19 07:30:00"
          v-model="form.registration_deadline"
        />
        <text class="text-gray-400 text-xs mt-1 block">
          格式：YYYY-MM-DD HH:mm:ss，用于倒计时
        </text>
      </view>

      <!-- 联系人 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">联系人</text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="请输入联系人姓名"
          v-model="form.contact_name"
        />
      </view>

      <!-- 联系电话 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">联系电话</text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="请输入联系电话"
          type="number"
          v-model="form.contact_phone"
        />
      </view>

      <!-- 个人参赛承诺书图片 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">个人参赛承诺书图片</text>
        <view class="bg-gray-100 rounded-lg p-3">
          <image
            v-if="form.personal_promise_image"
            :src="personalPromisePreviewUrl"
            mode="widthFix"
            class="w-full rounded"
            @tap="previewImage(personalPromisePreviewUrl)"
          />
          <text v-else class="text-gray-400 text-xs block">未上传图片</text>
          <view class="flex mt-3">
            <view
              class="flex-1 bg-blue-500 rounded-lg py-2 text-center"
              :class="uploadingPersonal ? 'opacity-50' : ''"
              @tap="choosePromiseImage('personal')"
            >
              <text class="text-white text-sm">{{ uploadingPersonal ? '上传中...' : '上传图片' }}</text>
            </view>
            <view
              v-if="form.personal_promise_image"
              class="ml-2 px-4 bg-gray-200 rounded-lg flex items-center justify-center"
              @tap="clearPromiseImage('personal')"
            >
              <text class="text-gray-600 text-sm">清空</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 健康安全承诺书图片 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">健康安全承诺书图片</text>
        <view class="bg-gray-100 rounded-lg p-3">
          <image
            v-if="form.health_promise_image"
            :src="healthPromisePreviewUrl"
            mode="widthFix"
            class="w-full rounded"
            @tap="previewImage(healthPromisePreviewUrl)"
          />
          <text v-else class="text-gray-400 text-xs block">未上传图片</text>
          <view class="flex mt-3">
            <view
              class="flex-1 bg-blue-500 rounded-lg py-2 text-center"
              :class="uploadingHealth ? 'opacity-50' : ''"
              @tap="choosePromiseImage('health')"
            >
              <text class="text-white text-sm">{{ uploadingHealth ? '上传中...' : '上传图片' }}</text>
            </view>
            <view
              v-if="form.health_promise_image"
              class="ml-2 px-4 bg-gray-200 rounded-lg flex items-center justify-center"
              @tap="clearPromiseImage('health')"
            >
              <text class="text-gray-600 text-sm">清空</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 测试通知 -->
      <view class="bg-white rounded-xl p-4 mb-3">
        <text class="block text-gray-800 text-sm font-bold mb-2">测试缴费通知</text>
        <input
          class="bg-gray-100 rounded-lg px-3 py-2 text-sm w-full"
          placeholder="输入准考证号（用于测试发送）"
          v-model="testTicketNo"
        />
        <view
          class="bg-orange-500 rounded-lg py-2 text-center mt-3"
          :class="testingNotify ? 'opacity-50' : ''"
          @tap="testPaymentNotify"
        >
          <text class="text-white text-sm">{{ testingNotify ? '发送中...' : '测试通知' }}</text>
        </view>
        <text class="text-gray-400 text-xs mt-2 block">仅管理员可用，按准考证号向对应用户发送测试通知</text>
      </view>

      <!-- 保存按钮 -->
      <view
        class="bg-blue-500 rounded-xl py-3 text-center mt-2"
        :class="saving ? 'opacity-50' : ''"
        @tap="saveSettings"
      >
        <text class="text-white text-sm font-medium">
          {{ saving ? '保存中...' : '保存设置' }}
        </text>
      </view>
    </view>

    <view class="h-6"></view>
  </view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
  data() {
    return {
      loading: true,
      saving: false,
      uploadingPersonal: false,
      uploadingHealth: false,
      personalPromisePreviewUrl: '',
      healthPromisePreviewUrl: '',
      testingNotify: false,
      subscribeTemplateId: '',
      testTicketNo: '',
      form: {
        event_title: '',
        event_location: '',
        event_date: '',
        registration_deadline: '',
        contact_name: '',
        contact_phone: '',
        personal_promise_image: '',
        health_promise_image: '',
      },
    };
  },
  onLoad() {
    this.loadSettings();
    this.loadSubscribeConfig();
  },
  methods: {
    async loadSubscribeConfig() {
      try {
        const res = await uniCloud.callFunction({
          name: 'sign-payment',
          data: {
            action: 'getSubscribeConfig',
          },
        });
        if (res.result.code === 200) {
          this.subscribeTemplateId = (res.result.data && res.result.data.template_id) || '';
        }
      } catch (e) {
        this.subscribeTemplateId = '';
      }
    },
    async requestSubscribeForTest() {
      // #ifdef MP-WEIXIN
      if (!this.subscribeTemplateId) return null;
      return new Promise((resolve) => {
        wx.requestSubscribeMessage({
          tmplIds: [this.subscribeTemplateId],
          success: (res) => {
            resolve(res[this.subscribeTemplateId] === 'accept');
          },
          fail: () => resolve(false),
        });
      });
      // #endif
      // #ifndef MP-WEIXIN
      return null;
      // #endif
    },
    async loadSettings() {
      this.loading = true;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'getSettings',
            openid: userStore.openid,
          },
        });
        if (res.result.code === 200) {
          const map = res.result.data || {};
          Object.keys(this.form).forEach((key) => {
            if (map[key]) {
              this.form[key] = map[key].value || '';
            }
          });
          await this.refreshPromisePreviewUrls();
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '加载失败', icon: 'none' });
      }
      this.loading = false;
    },
    async saveSettings() {
      if (this.saving) return;
      this.saving = true;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'updateSettings',
            openid: userStore.openid,
            settings: { ...this.form },
          },
        });
        if (res.result.code === 200) {
          uni.showToast({ title: '保存成功', icon: 'success' });
        } else {
          uni.showToast({
            title: res.result.message || '保存失败',
            icon: 'none',
          });
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '保存失败', icon: 'none' });
      }
      this.saving = false;
    },
    previewImage(url) {
      if (!url) return;
      uni.previewImage({ urls: [url], current: url });
    },
    clearPromiseImage(type) {
      if (type === 'personal') {
        this.form.personal_promise_image = '';
        this.personalPromisePreviewUrl = '';
      } else {
        this.form.health_promise_image = '';
        this.healthPromisePreviewUrl = '';
      }
    },
    async resolveImageUrl(fileIdOrUrl) {
      const raw = String(fileIdOrUrl || '').trim();
      if (!raw) return '';
      if (!raw.startsWith('cloud://')) return raw;
      try {
        const tempRes = await uniCloud.getTempFileURL({ fileList: [raw] });
        const file = (tempRes.fileList || [])[0] || {};
        return file.tempFileURL || '';
      } catch (e) {
        return '';
      }
    },
    async refreshPromisePreviewUrls() {
      this.personalPromisePreviewUrl = await this.resolveImageUrl(this.form.personal_promise_image);
      this.healthPromisePreviewUrl = await this.resolveImageUrl(this.form.health_promise_image);
    },
    choosePromiseImage(type) {
      if (type === 'personal' && this.uploadingPersonal) return;
      if (type === 'health' && this.uploadingHealth) return;
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: async (res) => {
          const filePath = (res.tempFilePaths || [])[0];
          if (!filePath) return;
          if (type === 'personal') this.uploadingPersonal = true;
          if (type === 'health') this.uploadingHealth = true;
          try {
            const uploadRes = await uniCloud.uploadFile({
              filePath,
              cloudPath: `promise-images/${type}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`,
            });
            const fileID = uploadRes.fileID || '';
            if (type === 'personal') {
              this.form.personal_promise_image = fileID;
              this.personalPromisePreviewUrl = filePath;
            }
            if (type === 'health') {
              this.form.health_promise_image = fileID;
              this.healthPromisePreviewUrl = filePath;
            }
            uni.showToast({ title: '上传成功', icon: 'success' });
          } catch (e) {
            console.error('上传承诺书图片失败:', e);
            uni.showToast({ title: '上传失败', icon: 'none' });
          }
          if (type === 'personal') this.uploadingPersonal = false;
          if (type === 'health') this.uploadingHealth = false;
        },
      });
    },
    async testPaymentNotify() {
      if (this.testingNotify) return;
      if (!this.testTicketNo) {
        uni.showToast({ title: '请输入准考证号', icon: 'none' });
        return;
      }
      this.testingNotify = true;
      try {
        const accepted = await this.requestSubscribeForTest();
        if (accepted === false) {
          uni.showToast({ title: '你未授权订阅，本号将无法收到测试通知', icon: 'none' });
        }
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-payment',
          data: {
            action: 'testPaymentSubscribe',
            openid: userStore.openid,
            ticket_no: this.testTicketNo,
          },
        });
        if (res.result.code === 200) {
          uni.showToast({ title: '测试通知已发送', icon: 'success' });
        } else {
          uni.showToast({ title: res.result.message || '发送失败', icon: 'none' });
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '发送失败', icon: 'none' });
      }
      this.testingNotify = false;
    },
  },
};
</script>
