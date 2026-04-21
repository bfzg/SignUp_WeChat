<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 模式一：报名成功（从报名页跳转过来） -->
    <view v-if="mode === 'single'">
      <view class="bg-blue-500 pt-10 pb-16 flex flex-col items-center">
        <view class="w-16 h-16 rounded-full bg-white flex items-center justify-center mb-3">
          <text class="text-blue-500 text-3xl font-bold">✓</text>
        </view>
        <text class="text-white text-lg font-bold">报名成功</text>
      </view>

      <view class="mx-3 -mt-8 bg-white rounded-xl p-4">
        <view class="text-center border-b border-gray-100 pb-4 mb-4">
          <text class="block text-gray-500 text-sm mb-1">准考证号</text>
          <text class="block text-gray-800 text-2xl font-bold">{{ regData.ticket_no }}</text>
        </view>
        <view v-for="row in singleRows" :key="row.label" class="flex py-2">
          <text class="text-gray-500 text-sm" style="width: 160rpx">{{ row.label }}</text>
          <text class="flex-1 text-sm" :class="row.cls || 'text-gray-800'">{{ row.value }}</text>
        </view>
      </view>

      <view v-if="regData.payment_status === 'unpaid'" class="mx-3 mt-3 bg-yellow-50 rounded-xl p-4">
        <text class="text-yellow-700 text-sm block">请尽快完成缴费，未缴费的报名可能会被取消。</text>
        <text v-if="regData.fee" class="text-yellow-700 text-sm block mt-1">
          报名费用：¥{{ (regData.fee / 100).toFixed(2) }}
        </text>
      </view>

      <view class="mx-3 mt-4">
        <view v-if="regData.payment_status === 'unpaid'" class="bg-blue-500 rounded-xl py-3 text-center mb-3" @tap="goPayment">
          <text class="text-white text-base font-medium">去缴费</text>
        </view>
        <view class="bg-white rounded-xl py-3 text-center border border-gray-200" @tap="goHome">
          <text class="text-gray-600 text-base">返回首页</text>
        </view>
      </view>
    </view>

    <!-- 模式二：我的报名列表（从个人中心进入） -->
    <view v-if="mode === 'list'">
      <view class="px-3 mt-3">
        <view class="bg-white rounded-xl p-3">
          <view class="flex items-center bg-gray-100 rounded-lg px-3 py-2">
            <input
              class="flex-1 text-sm"
              v-model="ticketNoQuery"
              placeholder="输入准考证号搜索报名信息"
              confirm-type="search"
              @input="onTicketInput"
              @confirm="searchByTicketNo"
            />
            <text
              v-if="ticketNoQuery"
              class="text-gray-400 text-xs ml-2"
              @tap="clearTicketNo"
            >
              清除
            </text>
          </view>
          <view class="mt-2 bg-blue-500 rounded-lg py-2 text-center" @tap="searchByTicketNo">
            <text class="text-white text-xs">按准考证搜索</text>
          </view>
        </view>
      </view>

      <view v-if="loading" class="text-center py-8">
        <text class="text-gray-400 text-sm">加载中...</text>
      </view>
      <view v-else-if="registrations.length === 0" class="text-center py-16">
        <text class="block text-gray-300 text-5xl mb-4">📋</text>
        <text class="block text-gray-400 text-sm">暂无报名记录</text>
      </view>
      <view v-else class="px-3 mt-3">
        <view
          v-for="item in registrations"
          :key="item._id"
          class="bg-white rounded-xl p-4 mb-3"
          @tap="viewTicket(item)"
        >
          <view class="flex items-center mb-2">
            <text class="text-gray-900 text-xs font-medium bg-gray-100 px-2 py-1 rounded">
              {{ item.ticket_no }}
            </text>
            <view class="flex-1"></view>
            <text
              class="text-xs px-2 py-1 rounded"
              :class="paymentClass(item.payment_status)"
            >
              {{ paymentText(item.payment_status) }}
            </text>
          </view>
          <view class="flex items-center mb-1">
            <text class="text-gray-800 text-sm font-medium">{{ item.name }}</text>
            <text class="text-gray-500 text-xs ml-2">{{ item.gender === 'male' ? '男' : '女' }}</text>
          </view>
          <view class="flex items-center">
            <text class="text-gray-600 text-sm">{{ item.event_name }}</text>
            <text class="text-gray-400 text-xs ml-2">{{ item.school }}</text>
          </view>
          <view v-if="item.payment_status === 'unpaid'" class="mt-2">
            <view class="bg-blue-500 rounded-lg py-2 text-center" @tap.stop="goPaymentFromList(item)">
              <text class="text-white text-xs">去缴费</text>
            </view>
          </view>
        </view>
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
      mode: 'list',
      regData: {},
      registrations: [],
      loading: false,
      ticketNoQuery: ''
    };
  },
  computed: {
    singleRows() {
      const d = this.regData;
      return [
        { label: '姓名', value: d.name },
        { label: '性别', value: d.gender === 'male' ? '男' : '女' },
        { label: '学校', value: d.school },
        { label: '手机号', value: d.phone },
        { label: '身份证号', value: d.id_card_masked },
        { label: '比赛项目', value: d.event_name },
        { label: '缴费状态', value: this.paymentText(d.payment_status), cls: d.payment_status === 'paid' ? 'text-green-600 font-medium' : d.payment_status === 'admin_free' ? 'text-blue-600 font-medium' : 'text-red-500 font-medium' }
      ];
    }
  },
  onLoad(options) {
    if (options.data) {
      try {
        this.regData = JSON.parse(decodeURIComponent(options.data));
        this.mode = 'single';
      } catch (e) {
        console.error('解析报名数据失败:', e);
        this.mode = 'list';
        this.loadRegistrations();
      }
    } else {
      this.mode = 'list';
      this.loadRegistrations();
    }
  },
  methods: {
    clearTicketNo() {
      this.ticketNoQuery = '';
      this.loadRegistrations();
    },
    onTicketInput(e) {
      const value = String((e && e.detail && e.detail.value) || this.ticketNoQuery || '').trim();
      if (!value) {
        this.loadRegistrations();
      }
    },
    async searchByTicketNo() {
      const ticketNo = String(this.ticketNoQuery || '').trim();
      if (!ticketNo) {
        uni.showToast({ title: '请输入准考证号', icon: 'none' });
        return;
      }

      this.loading = true;
      try {
        const res = await uniCloud.callFunction({
          name: 'sign-register',
          data: {
            action: 'getTicket',
            ticket_no: ticketNo
          }
        });

        if (res.result.code === 200 && res.result.data) {
          this.registrations = [res.result.data];
        } else {
          this.registrations = [];
          uni.showToast({ title: res.result.message || '未找到报名信息', icon: 'none' });
        }
      } catch (e) {
        console.error(e);
        this.registrations = [];
        uni.showToast({ title: '查询失败', icon: 'none' });
      }
      this.loading = false;
    },
    async loadRegistrations() {
      this.loading = true;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-register',
          data: {
            action: 'getMyRegistrations',
            openid: userStore.openid
          }
        });
        if (res.result.code === 200) {
          this.registrations = res.result.data;
        }
      } catch (e) {
        console.error(e);
      }
      this.loading = false;
    },
    paymentText(status) {
      const map = { paid: '已缴费', unpaid: '未缴费', admin_free: '免缴费' };
      return map[status] || '未知';
    },
    paymentClass(status) {
      const map = {
        paid: 'text-green-600 bg-gray-50',
        unpaid: 'text-orange-600 bg-orange-50',
        admin_free: 'text-purple-600 bg-purple-50'
      };
      return map[status] || 'text-gray-600 bg-gray-50';
    },
    viewTicket(item) {
      if (item.payment_status === 'unpaid') {
        this.goPaymentFromList(item);
        return;
      }
      uni.navigateTo({
        url: `/pages/ticket/ticket?ticket_no=${item.ticket_no}`
      });
    },
    goPayment() {
      const data = encodeURIComponent(JSON.stringify(this.regData));
      uni.navigateTo({
        url: `/pages/payment/payment?registration_id=${this.regData._id}&data=${data}`
      });
    },
    goPaymentFromList(item) {
      const data = encodeURIComponent(JSON.stringify(item));
      uni.navigateTo({
        url: `/pages/payment/payment?registration_id=${item._id}&data=${data}`
      });
    },
    goHome() {
      uni.reLaunch({ url: '/pages/index/index' });
    },
  }
};
</script>

<style></style>
