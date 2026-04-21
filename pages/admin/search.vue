<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 搜索栏 -->
    <view class="bg-white p-3 sticky-top">
      <view class="flex items-center bg-gray-100 rounded-lg px-3 py-2">
        <text class="text-gray-400 mr-2">🔍</text>
        <input
          class="flex-1 text-sm"
          placeholder="准考证号/姓名/手机号/身份证号"
          v-model="keyword"
          confirm-type="search"
          @confirm="doSearch"
        />
        <text
          v-if="keyword"
          class="text-gray-400 text-sm ml-2"
          @tap="clearSearch"
        >
          清除
        </text>
      </view>

      <view class="flex mt-2">
        <view class="flex-1 text-center py-1" @tap="doSearch">
          <text class="text-gray-900 text-sm font-medium">搜索</text>
        </view>
        <view class="flex-1 text-center py-1" @tap="loadStats">
          <text class="text-gray-500 text-sm font-medium">统计</text>
        </view>
      </view>
    </view>

    <!-- 统计面板 -->
    <view v-if="showStats" class="mx-3 mt-3 bg-white rounded-xl p-4">
      <text class="block text-gray-800 font-bold text-base mb-3">报名统计</text>
      <view class="flex mb-3">
        <view class="flex-1 text-center">
          <text class="block text-gray-900 text-2xl font-bold">
            {{ stats.total || 0 }}
          </text>
          <text class="block text-gray-500 text-sm mt-1">总报名</text>
        </view>
        <view class="flex-1 text-center">
          <text class="block text-gray-900 text-2xl font-bold">
            {{ stats.paid || 0 }}
          </text>
          <text class="block text-gray-500 text-sm mt-1">已缴费</text>
        </view>
        <view class="flex-1 text-center">
          <text class="block text-orange-600 text-2xl font-bold">
            {{ stats.unpaid || 0 }}
          </text>
          <text class="block text-gray-500 text-sm mt-1">未缴费</text>
        </view>
        <view class="flex-1 text-center">
          <text class="block text-gray-900 text-2xl font-bold">
            {{ stats.adminFree || 0 }}
          </text>
          <text class="block text-gray-500 text-sm mt-1">免缴费</text>
        </view>
      </view>
      <view v-if="stats.eventStats && stats.eventStats.length > 0">
        <text class="block text-gray-700 text-sm font-medium mb-2">
          各项目报名数：
        </text>
        <view
          v-for="es in stats.eventStats"
          :key="es.key || es.event_id || es.event_name"
          class="flex items-center py-1"
          @tap="onEventStatTap(es)"
        >
          <text
            class="flex-1 text-sm"
            :class="es.count > 0 ? 'text-blue-600' : 'text-gray-700'"
          >
            {{ es.event_name }}
          </text>
          <text
            class="text-sm font-medium"
            :class="es.count > 0 ? 'text-blue-600' : 'text-gray-900'"
          >
            {{ es.count }}人
          </text>
        </view>
        <text class="block text-gray-400 text-xs mt-1">
          点击人数大于0的项目可查看报名人员
        </text>
      </view>
    </view>

    <!-- 未缴费用户卡片 -->
    <view v-if="showStats" class="mx-3 mt-3 bg-white rounded-xl p-4">
      <view class="flex items-center mb-2">
        <text class="text-gray-700 text-sm font-medium">
          未缴费用户（{{ (stats.unpaidList || []).length }}）
        </text>
      </view>
      <view v-if="stats.unpaidList && stats.unpaidList.length > 0">
        <view
          v-for="item in stats.unpaidList"
          :key="item._id"
          class="py-2 mb-2 border-b border-gray-200"
        >
          <view class="flex items-center">
            <text class="text-gray-900 font-medium">{{ item.name }}</text>
            <text class="text-gray-500 text-sm ml-2">{{ item.ticket_no }}</text>
          </view>
          <view class="flex items-center mt-1">
            <text class="text-gray-600 text-sm flex-1">{{ item.school }}</text>
            <text class="text-sm ml-2">{{ item.phone }}</text>
          </view>
          <view class="flex items-center mt-1">
            <text class="text-gray-500 text-sm flex-1">
              {{ item.event_name }}
            </text>
            <text class="text-gray-400 text-sm">
              {{ formatTime(item.create_time) }}
            </text>
          </view>
        </view>
      </view>
      <view v-else class="text-center py-3">
        <text class="text-gray-400 text-sm">暂无未缴费用户</text>
      </view>
    </view>

    <!-- 搜索结果列表 -->
    <view v-if="!showStats" class="px-3 mt-3">
      <view v-if="loading" class="text-center py-8">
        <text class="text-gray-400 text-sm">搜索中...</text>
      </view>
      <view
        v-else-if="searchDone && list.length === 0"
        class="text-center py-8"
      >
        <text class="text-gray-400 text-sm">未找到匹配的报名记录</text>
      </view>
      <view v-else>
        <view class="flex items-center justify-between mb-2">
          <text v-if="searchDone" class="block text-gray-500">
            共找到 {{ total }} 条记录
          </text>
          <view class="px-3 py-2 flex items-center">
            <picker
              class="flex-1"
              :range="eventOptions"
              :value="selectedEventIndex"
              @change="onEventFilterChange"
            >
              <view class="flex items-center justify-end">
                <text
                  :class="
                    selectedEventIndex > 0 ? 'text-gray-900' : 'text-gray-500'
                  "
                >
                  {{ eventOptions[selectedEventIndex] || '全部项目' }}
                </text>
              </view>
            </picker>
          </view>
        </view>
        <view
          v-for="item in list"
          :key="item._id"
          class="bg-white rounded-xl p-4 mb-3"
          @tap="showDetail(item)"
        >
          <view class="flex items-center mb-2">
            <text
              class="text-gray-900 text-xs font-medium bg-gray-100 px-2 py-1 rounded"
            >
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
            <text class="text-gray-800 text-sm font-medium">
              {{ item.name }}
            </text>
            <text class="text-gray-500 text-xs ml-2">
              {{ item.gender === 'male' ? '男' : '女' }}
            </text>
            <text class="text-gray-500 text-xs ml-2">{{ item.school }}</text>
          </view>
          <view class="flex items-center">
            <text class="text-gray-500 text-xs">{{ item.event_name }}</text>
            <text class="text-gray-400 text-xs ml-2">{{ item.phone }}</text>
          </view>
          <view class="mt-1">
            <text class="text-gray-400 text-xs">
              {{ item.registered_by === 'admin' ? '管理员报名' : '自主报名' }}
              · {{ formatTime(item.create_time) }}
            </text>
          </view>
          <view class="pt-1 flex justify-end ">
              <view
              v-if="item.payment_status === 'paid' || item.payment_status === 'admin_free'"
              class="mr-2 px-2 py-1 rounded bg-blue-50"
              @tap.stop="goTicket(item)"
            >
              <text class="text-blue-600 text-xs">查看准考证</text>
            </view>
          </view>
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
      keyword: '',
      eventOptions: ['全部项目'],
      selectedEventIndex: 0,
      list: [],
      total: 0,
      loading: false,
      searchDone: false,
      showStats: false,
      stats: {},
    };
  },
  onLoad() {
    this.loadEventOptions();
    this.doSearch();
  },
  methods: {
    async loadEventOptions() {
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'listEvents',
            openid: userStore.openid,
          },
        });
        if (res.result.code === 200) {
          const names = (res.result.data || [])
            .map((item) => String(item.name || '').trim())
            .filter(Boolean);
          this.eventOptions = ['全部项目', ...names];
        }
      } catch (e) {
        console.error('加载项目筛选失败:', e);
      }
    },
    async doSearch() {
      this.showStats = false;
      this.loading = true;
      this.searchDone = false;
      try {
        const selectedEvent =
          this.selectedEventIndex > 0
            ? this.eventOptions[this.selectedEventIndex]
            : '';
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'searchRegistration',
            openid: userStore.openid,
            keyword: this.keyword,
            event_item: selectedEvent,
          },
        });
        if (res.result.code === 200) {
          this.list = res.result.data.list;
          this.total = res.result.data.total;
        } else {
          uni.showToast({ title: res.result.message, icon: 'none' });
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '查询失败', icon: 'none' });
      }
      this.loading = false;
      this.searchDone = true;
    },
    clearSearch() {
      this.keyword = '';
      this.doSearch();
    },
    onEventFilterChange(e) {
      this.selectedEventIndex = Number((e.detail && e.detail.value) || 0);
      this.doSearch();
    },
    clearEventFilter() {
      this.selectedEventIndex = 0;
      this.doSearch();
    },
    async onEventStatTap(es) {
      if (!es || !es.event_name || Number(es.count || 0) <= 0) return;
      this.showStats = false;
      this.loading = true;
      this.searchDone = false;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'searchRegistration',
            openid: userStore.openid,
            event_item: es.event_name,
          },
        });
        if (res.result.code === 200) {
          this.keyword = '';
          const idx = this.eventOptions.findIndex(
            (name) => name === es.event_name
          );
          if (idx > 0) this.selectedEventIndex = idx;
          this.list = res.result.data.list || [];
          this.total = res.result.data.total || 0;
        } else {
          uni.showToast({
            title: res.result.message || '查询失败',
            icon: 'none',
          });
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '查询失败', icon: 'none' });
      }
      this.loading = false;
      this.searchDone = true;
    },
    async loadStats() {
      this.showStats = true;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'getRegistrationStats',
            openid: userStore.openid,
          },
        });
        if (res.result.code === 200) {
          this.stats = res.result.data;
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '加载统计失败', icon: 'none' });
      }
    },
    showDetail(item) {
      uni.navigateTo({
        url: `/pages/admin/registration-detail?registration_id=${item._id}`,
      });
    },
    goTicket(item) {
      if (!item || !item.ticket_no) {
        uni.showToast({ title: '缺少准考证号', icon: 'none' });
        return;
      }
      uni.navigateTo({
        url: `/pages/ticket/ticket?ticket_no=${item.ticket_no}`,
      });
    },
    paymentText(status) {
      const map = { paid: '已缴费', unpaid: '未缴费', admin_free: '免缴费' };
      return map[status] || status;
    },
    paymentClass(status) {
      const map = {
        paid: 'text-green-600 bg-gray-50',
        unpaid: 'text-orange-600 bg-orange-50',
        admin_free: 'text-purple-600 bg-purple-50',
      };
      return map[status] || 'text-gray-600 bg-gray-50';
    },
    formatTime(ts) {
      if (!ts) return '';
      return dayjs(ts).format('YYYY-MM-DD HH:mm');
    },
  },
};
</script>

<style>
.sticky-top {
  position: sticky;
  top: 0;
  z-index: 10;
}
</style>
