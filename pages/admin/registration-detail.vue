<template>
  <view class="min-h-screen bg-gray-50 p-3">
    <view v-if="loading" class="text-center py-10">
      <text class="text-gray-400 text-sm">加载中...</text>
    </view>

    <view v-else-if="!detail" class="text-center py-10">
      <text class="text-gray-400 text-sm">未找到报名详情</text>
    </view>

    <view v-else>
      <view class="bg-white rounded-xl p-4">
        <text class="block text-gray-900 text-base font-bold mb-3">基础信息</text>
        <view v-for="row in detailRows" :key="row.label" class="mb-2">
          <text class="text-gray-500 text-xs">{{ row.label }}</text>
          <text class="block text-gray-800 text-sm mt-1">{{ row.value }}</text>
        </view>
      </view>

      <view class="bg-white rounded-xl p-4 mt-3">
        <text class="block text-gray-900 text-base font-bold mb-3">承诺书签名</text>

        <view class="mb-4">
          <text class="text-gray-500 text-xs block mb-2">个人参赛承诺书签名</text>
          <image
            v-if="personalSignUrl"
            class="sign-image"
            :src="personalSignUrl"
            mode="aspectFit"
            @tap="previewSignature(personalSignUrl)"
          />
          <text v-else class="text-gray-400 text-sm">未上传</text>
        </view>

        <view class="mb-4">
          <text class="text-gray-500 text-xs block mb-2">个人参赛承诺书（监护人）签名</text>
          <image
            v-if="personalGuardianSignUrl"
            class="sign-image"
            :src="personalGuardianSignUrl"
            mode="aspectFit"
            @tap="previewSignature(personalGuardianSignUrl)"
          />
          <text v-else class="text-gray-400 text-sm">未上传</text>
        </view>

        <view class="mb-4">
          <text class="text-gray-500 text-xs block mb-2">健康安全承诺书签名</text>
          <image
            v-if="healthSignUrl"
            class="sign-image"
            :src="healthSignUrl"
            mode="aspectFit"
            @tap="previewSignature(healthSignUrl)"
          />
          <text v-else class="text-gray-400 text-sm">未上传</text>
        </view>

        <view>
          <text class="text-gray-500 text-xs block mb-2">健康安全承诺书（监护人）签名</text>
          <image
            v-if="healthGuardianSignUrl"
            class="sign-image"
            :src="healthGuardianSignUrl"
            mode="aspectFit"
            @tap="previewSignature(healthGuardianSignUrl)"
          />
          <text v-else class="text-gray-400 text-sm">未上传</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';
import dayjs from 'dayjs';

export default {
  data() {
    return {
      registrationId: '',
      detail: null,
      loading: true,
      personalSignUrl: '',
      healthSignUrl: '',
      personalGuardianSignUrl: '',
      healthGuardianSignUrl: '',
    };
  },
  computed: {
    detailRows() {
      if (!this.detail) return [];
      return [
        { label: '准考证号', value: this.detail.ticket_no || '-' },
        { label: '姓名', value: this.detail.name || '-' },
        { label: '性别', value: this.detail.gender === 'male' ? '男' : this.detail.gender === 'female' ? '女' : '-' },
        { label: '衣服尺码', value: this.detail.clothes_size || '-' },
        { label: '学校', value: this.detail.school || '-' },
        { label: '手机号', value: this.detail.phone || '-' },
        { label: '身份证号', value: this.detail.id_card || '-' },
        { label: '比赛项目', value: this.detail.event_name || '-' },
        { label: '缴费状态', value: this.paymentText(this.detail.payment_status) },
        { label: '微信支付单号', value: this.detail.payment_order_no || '-' },
        { label: '报名方式', value: this.detail.registered_by === 'admin' ? '管理员报名' : '自主报名' },
        { label: '报名时间', value: this.formatTime(this.detail.create_time) },
      ];
    },
  },
  onLoad(options) {
    this.registrationId = options.registration_id || '';
    this.loadDetail();
  },
  methods: {
    async loadDetail() {
      if (!this.registrationId) {
        this.loading = false;
        return;
      }
      this.loading = true;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'getRegistrationDetail',
            openid: userStore.openid,
            registration_id: this.registrationId,
          },
        });
        if (res.result.code === 200) {
          this.detail = res.result.data;
          await this.resolveSignatureUrls();
        } else {
          uni.showToast({ title: res.result.message || '加载失败', icon: 'none' });
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '加载失败', icon: 'none' });
      }
      this.loading = false;
    },
    async resolveSignatureUrls() {
      const personal = this.detail.personal_promise_signature || '';
      const personalGuardian = this.detail.personal_guardian_signature || '';
      const health = this.detail.health_promise_signature || '';
      const healthGuardian = this.detail.health_guardian_signature || '';

      this.personalSignUrl = personal && !personal.startsWith('cloud://') ? personal : '';
      this.personalGuardianSignUrl = personalGuardian && !personalGuardian.startsWith('cloud://') ? personalGuardian : '';
      this.healthSignUrl = health && !health.startsWith('cloud://') ? health : '';
      this.healthGuardianSignUrl = healthGuardian && !healthGuardian.startsWith('cloud://') ? healthGuardian : '';

      const cloudFiles = [personal, personalGuardian, health, healthGuardian].filter((f) => f && f.startsWith('cloud://'));
      if (cloudFiles.length === 0) return;

      const tempRes = await uniCloud.getTempFileURL({ fileList: cloudFiles });
      const map = new Map();
      (tempRes.fileList || []).forEach((f) => {
        if (f && f.fileID && f.tempFileURL) map.set(f.fileID, f.tempFileURL);
      });

      if (personal && map.get(personal)) this.personalSignUrl = map.get(personal);
      if (personalGuardian && map.get(personalGuardian)) this.personalGuardianSignUrl = map.get(personalGuardian);
      if (health && map.get(health)) this.healthSignUrl = map.get(health);
      if (healthGuardian && map.get(healthGuardian)) this.healthGuardianSignUrl = map.get(healthGuardian);
    },
    previewSignature(url) {
      if (!url) return;
      uni.previewImage({ urls: [url], current: url });
    },
    paymentText(status) {
      const map = { paid: '已缴费', unpaid: '未缴费', admin_free: '免缴费' };
      return map[status] || status || '-';
    },
    formatTime(ts) {
      if (!ts) return '-';
      return dayjs(ts).format('YYYY-MM-DD HH:mm:ss');
    },
  },
};
</script>

<style>
.sign-image {
  width: 100%;
  height: 220rpx;
  border-radius: 12rpx;
  border: 1px solid #e5e7eb;
  background: #fff;
}
</style>
