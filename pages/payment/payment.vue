<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 报名信息 -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4">
      <text class="block text-gray-800 font-bold text-base mb-3">报名信息</text>
      <view class="flex py-2">
        <text class="text-gray-500 text-sm" style="width: 160rpx">姓名</text>
        <text class="flex-1 text-gray-800 text-sm">{{ regInfo.name }}</text>
      </view>
      <view class="flex py-2">
        <text class="text-gray-500 text-sm" style="width: 160rpx">比赛项目</text>
        <text class="flex-1 text-gray-800 text-sm">{{ regInfo.event_name }}</text>
      </view>
      <view class="flex py-2">
        <text class="text-gray-500 text-sm" style="width: 160rpx">准考证号</text>
        <text class="flex-1 text-gray-800 text-sm">{{ regInfo.ticket_no }}</text>
      </view>
    </view>

    <!-- 缴费金额 -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4 text-center">
      <text class="block text-gray-500 text-sm mb-2">应缴金额</text>
      <text class="block text-gray-900 text-3xl font-bold">
        ¥{{ displayFee }}
      </text>
    </view>

    <!-- 缴费状态 -->
    <view v-if="paymentStatus === 'paid' || paymentStatus === 'admin_free'" class="mx-3 mt-3 bg-gray-100 rounded-xl p-4 text-center">
      <text class="text-gray-900 text-base font-bold block">✓ 已缴费</text>
      <text v-if="paymentTime" class="text-gray-500 text-sm block mt-1">
        缴费时间：{{ formatTime(paymentTime) }}
      </text>
    </view>

    <!-- 操作按钮 -->
    <view class="mx-3 mt-4">
      <button
        v-if="paymentStatus === 'unpaid'"
        class="w-full bg-blue-500 text-white rounded-xl py-3 text-base font-medium"
        :class="paying ? 'opacity-50' : ''"
        :disabled="paying"
        @tap="handlePay"
      >
        {{ paying ? '支付中...' : '立即缴费' }}
      </button>

      <button
        v-if="paymentStatus === 'paid' || paymentStatus === 'admin_free'"
        class="w-full bg-blue-500 text-white rounded-xl py-3 text-base font-medium"
        @tap="goTicket"
      >
        查看准考证
      </button>

      <button
        v-if="paymentStatus === 'paid' || paymentStatus === 'admin_free'"
        class="w-full bg-white text-gray-600 rounded-xl py-3 text-base border border-gray-200 mt-3"
        @tap="goHome"
      >
        返回首页
      </button>

      <button
        v-if="paymentStatus === 'unpaid'"
        class="w-full bg-white text-gray-600 rounded-xl py-3 text-base border border-gray-200 mt-3"
        @tap="goHome"
      >
        稍后缴费
      </button>
    </view>

    <view class="h-6"></view>
  </view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';
import dayjs from 'dayjs';

export default {
  data() {
    return {
      registrationId: '',
      subscribeTemplateId: '',
      regInfo: {
        name: '',
        event_name: '',
        ticket_no: '',
        fee: 0,
      },
      paymentStatus: 'unpaid',
      paymentTime: null,
      paymentOrderNo: '',
      paying: false,
      pollTimer: null,
    };
  },
  computed: {
    displayFee() {
      const fee = this.regInfo.fee || 0;
      return (fee / 100).toFixed(2);
    },
  },
  onLoad(options) {
    this.registrationId = options.registration_id || '';
    if (options.data) {
      try {
        const data = JSON.parse(decodeURIComponent(options.data));
        this.regInfo = {
          name: data.name || '',
          event_name: data.event_name || '',
          ticket_no: data.ticket_no || '',
          fee: data.fee || 0,
        };
        this.paymentStatus = data.payment_status || 'unpaid';
        this.registrationId = data._id || this.registrationId;
      } catch (e) {
        console.error('解析缴费数据失败:', e);
      }
    }
    if (this.registrationId) {
      this.loadRegistration();
    }
    this.loadSubscribeConfig();
  },
  onUnload() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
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
    async requestSubscribeBeforePay() {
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
    formatTime(ts) {
      if (!ts) return '';
      return dayjs(ts).format('YYYY-MM-DD HH:mm:ss');
    },
    async loadRegistration() {
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-register',
          data: {
            action: 'getMyRegistrations',
            openid: userStore.userInfo.openid,
          },
        });
        if (res.result.code === 200) {
          const list = res.result.data || [];
          const reg = list.find((r) => r._id === this.registrationId);
          if (reg) {
            this.regInfo = {
              name: reg.name,
              event_name: reg.event_name,
              ticket_no: reg.ticket_no,
              fee: reg.fee || this.regInfo.fee,
            };
            this.paymentStatus = reg.payment_status;
          }
        }
      } catch (e) {
        console.log('加载报名信息失败');
      }
    },
    async handlePay() {
      if (this.paying) return;
      this.paying = true;

      const userStore = useUserStore();
      if (!userStore.isLoggedIn) {
        uni.showToast({ title: '请先登录', icon: 'none' });
        this.paying = false;
        return;
      }

      try {
        const subscribeAccepted = await this.requestSubscribeBeforePay();
        if (subscribeAccepted === false) {
          uni.showToast({ title: '未授权订阅通知，支付成功后将收不到通知', icon: 'none' });
        }

        const res = await uniCloud.callFunction({
          name: 'sign-payment',
          data: {
            action: 'createOrder',
            openid: userStore.userInfo.openid,
            registration_id: this.registrationId,
          },
        });

        const result = res.result;
        if (result.code === 409) {
          // 已缴费
          this.paymentStatus = 'paid';
          await this.fetchLatestPaidInfo();
          this.showPaidResult(this.paymentOrderNo);
          this.paying = false;
          return;
        }

        if (result.code !== 200) {
          uni.showToast({ title: result.message || '创建订单失败', icon: 'none' });
          this.paying = false;
          return;
        }

        const data = result.data;

        // 免费项目
        if (data.free) {
          this.paymentStatus = 'paid';
          this.paymentTime = Date.now();
          uni.showToast({ title: '该项目免费，已自动完成', icon: 'success' });
          this.paying = false;
          return;
        }

        // 模拟支付模式（微信支付未配置时）
        if (data.mock) {
          this.handleMockPay(data);
          return;
        }

        // 真实微信支付
        const payParams = data.payParams;
        uni.requestPayment({
          provider: 'wxpay',
          timeStamp: payParams.timeStamp,
          nonceStr: payParams.nonceStr,
          package: payParams.package,
          signType: payParams.signType,
          paySign: payParams.paySign,
          success: () => {
            this.startPolling();
          },
          fail: (err) => {
            if (err.errMsg && err.errMsg.includes('cancel')) {
              uni.showToast({ title: '已取消支付', icon: 'none' });
            } else {
              uni.showToast({ title: '支付失败', icon: 'none' });
            }
            this.paying = false;
          },
        });
      } catch (e) {
        console.error('支付失败:', e);
        uni.showToast({ title: '网络错误，请重试', icon: 'none' });
        this.paying = false;
      }
    },
    handleMockPay(data) {
      uni.showModal({
        title: '模拟支付',
        content: `微信支付未配置，是否模拟支付 ¥${(data.total_fee / 100).toFixed(2)}？\n（仅用于测试）`,
        success: async (res) => {
          if (res.confirm) {
            try {
              const userStore = useUserStore();
              const mockRes = await uniCloud.callFunction({
                name: 'sign-payment',
                data: {
                  action: 'mockPay',
                  openid: userStore.userInfo.openid,
                  registration_id: this.registrationId,
                },
              });
              if (mockRes.result.code === 200) {
                this.paymentStatus = 'paid';
                this.paymentTime = mockRes.result.data.payment_time;
                this.paymentOrderNo = mockRes.result.data.payment_order_no || '';
                this.showPaidResult(this.paymentOrderNo);
              } else {
                uni.showToast({ title: mockRes.result.message || '模拟支付失败', icon: 'none' });
              }
            } catch (e) {
              uni.showToast({ title: '模拟支付失败', icon: 'none' });
            }
          }
          this.paying = false;
        },
      });
    },
    startPolling() {
      let count = 0;
      this.pollTimer = setInterval(async () => {
        count++;
        if (count > 10) {
          clearInterval(this.pollTimer);
          this.pollTimer = null;
          this.paying = false;
          uni.showToast({ title: '支付结果查询超时，请稍后查看', icon: 'none' });
          return;
        }
        try {
          const userStore = useUserStore();
          const res = await uniCloud.callFunction({
            name: 'sign-payment',
            data: {
              action: 'queryOrder',
              registration_id: this.registrationId,
              openid: userStore.userInfo.openid,
            },
          });
          if (res.result.code === 200 && res.result.data.payment_status === 'paid') {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
            this.paymentStatus = 'paid';
            this.paymentTime = res.result.data.payment_time;
            this.paymentOrderNo = res.result.data.payment_order_no || '';
            this.paying = false;
            this.showPaidResult(this.paymentOrderNo);
          }
        } catch (e) {
          // 继续轮询
        }
      }, 2000);
    },
    showPaidResult(orderNo) {
      uni.showModal({
        title: '缴费成功',
        content: orderNo ? `已缴费\n微信订单号：${orderNo}` : '已缴费',
        showCancel: false,
      });
    },
    async fetchLatestPaidInfo() {
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-payment',
          data: {
            action: 'queryOrder',
            registration_id: this.registrationId,
            openid: userStore.userInfo.openid,
          },
        });
        if (res.result.code === 200 && res.result.data) {
          this.paymentTime = res.result.data.payment_time || this.paymentTime;
          this.paymentOrderNo = res.result.data.payment_order_no || '';
        }
      } catch (e) {
        // ignore
      }
    },
    goHome() {
      uni.reLaunch({ url: '/pages/index/index' });
    },
    goTicket() {
      if (this.regInfo.ticket_no) {
        uni.navigateTo({
          url: `/pages/ticket/ticket?ticket_no=${this.regInfo.ticket_no}`,
        });
        return;
      }
      uni.navigateTo({ url: '/pages/ticket/ticket' });
    },
  },
};
</script>

<style></style>
