<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 顶部操作栏 -->
    <view class="bg-white p-3 flex items-center">
      <text class="flex-1 text-gray-800 font-bold text-base">学校管理</text>

      <view class="bg-blue-500 rounded-lg px-4 py-2" @tap="showAddForm">
        <text class="text-white text-sm">+ 添加学校</text>
      </view>
    </view>
    <!-- <view
      class="bg-gray-500 rounded-lg px-3 py-2 mr-2"
      @tap="batchImportSchools"
    >
      <text class="text-sm">批量导入</text>
    </view> -->
    <!-- 学校列表 -->
    <view class="px-3 mt-3">
      <view v-if="loading" class="text-center py-8">
        <text class="text-gray-400 text-sm">加载中...</text>
      </view>
      <view v-else-if="schools.length === 0" class="text-center py-8">
        <text class="text-gray-400 text-sm">暂无学校，请添加</text>
      </view>
      <view v-else>
        <view
          v-for="item in schools"
          :key="item._id"
          class="bg-white rounded-xl p-4 mb-3"
        >
          <view class="flex items-center justify-between">
            <view class="flex-1">
              <text class="text-gray-800 text-sm font-medium block">
                {{ item.name }}
              </text>
              <text class="text-gray-400 text-xs mt-1 block">
                排序: {{ item.sort_order || 0 }}
              </text>
            </view>
            <view class="flex items-center">
              <view
                class="px-2 py-1 rounded-full mr-2"
                @tap="toggleStatus(item)"
              >
                <text
                  class="text-xs"
                  :class="
                    item.status === 'active'
                      ? 'text-green-600'
                      : 'text-gray-400'
                  "
                >
                  {{ item.status === 'active' ? '启用' : '禁用' }}
                </text>
              </view>
              <view class="px-2 py-1" @tap="editSchool(item)">
                <text class="text-blue-500 text-xs">编辑</text>
              </view>
              <view class="px-2 py-1" @tap="deleteSchool(item)">
                <text class="text-red-500 text-xs">删除</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 添加/编辑弹窗 -->
    <view
      v-if="formVisible"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      @tap="formVisible = false"
    >
      <view class="bg-white rounded-xl p-4 mx-6 w-full" @tap.stop>
        <text class="block text-gray-800 font-bold text-base mb-4">
          {{ editingId ? '编辑学校' : '添加学校' }}
        </text>
        <view class="mb-4">
          <text class="text-gray-600 text-xs mb-1 block">学校名称</text>
          <input
            class="bg-gray-100 rounded-lg px-3 py-2 text-sm"
            placeholder="请输入学校名称"
            v-model="form.name"
          />
        </view>
        <view class="mb-4">
          <text class="text-gray-600 text-xs mb-1 block">
            排序权重（数字越小越靠前）
          </text>
          <input
            class="bg-gray-100 rounded-lg px-3 py-2 text-sm"
            type="number"
            placeholder="如：1"
            v-model="form.sort_order"
          />
        </view>
        <view class="flex">
          <view
            class="flex-1 text-center py-2 mr-2 bg-gray-100 rounded-lg"
            @tap="formVisible = false"
          >
            <text class="text-gray-600 text-sm">取消</text>
          </view>
          <view
            class="flex-1 text-center py-2 ml-2 bg-blue-500 rounded-lg"
            @tap="submitForm"
          >
            <text class="text-white text-sm">
              {{ editingId ? '保存' : '添加' }}
            </text>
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
      schools: [],
      loading: true,
      formVisible: false,
      editingId: '',
      form: {
        name: '',
        sort_order: '0',
      },
    };
  },
  onLoad() {
    this.loadSchools();
  },
  methods: {
    async loadSchools() {
      this.loading = true;
      try {
        const userStore = useUserStore();
        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'listSchools',
            openid: userStore.openid,
          },
        });
        if (res.result.code === 200) {
          this.schools = res.result.data || [];
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '加载失败', icon: 'none' });
      }
      this.loading = false;
    },
    showAddForm() {
      this.editingId = '';
      this.form = { name: '', sort_order: '0' };
      this.formVisible = true;
    },
    editSchool(item) {
      this.editingId = item._id;
      this.form = {
        name: item.name,
        sort_order: String(item.sort_order || 0),
      };
      this.formVisible = true;
    },
    async submitForm() {
      if (!this.form.name || !this.form.name.trim()) {
        uni.showToast({ title: '请输入学校名称', icon: 'none' });
        return;
      }
      try {
        const userStore = useUserStore();
        const action = this.editingId ? 'updateSchool' : 'addSchool';
        const data = {
          action,
          openid: userStore.openid,
          name: this.form.name,
          sort_order: this.form.sort_order,
        };
        if (this.editingId) data.school_id = this.editingId;

        const res = await uniCloud.callFunction({
          name: 'sign-admin',
          data,
        });
        if (res.result.code === 200) {
          uni.showToast({ title: res.result.message, icon: 'success' });
          this.formVisible = false;
          this.loadSchools();
        } else {
          uni.showToast({ title: res.result.message, icon: 'none' });
        }
      } catch (e) {
        console.error(e);
        uni.showToast({ title: '操作失败', icon: 'none' });
      }
    },
    async toggleStatus(item) {
      try {
        const userStore = useUserStore();
        const newStatus = item.status === 'active' ? 'disabled' : 'active';
        await uniCloud.callFunction({
          name: 'sign-admin',
          data: {
            action: 'updateSchool',
            openid: userStore.openid,
            school_id: item._id,
            status: newStatus,
          },
        });
        this.loadSchools();
      } catch (e) {
        uni.showToast({ title: '操作失败', icon: 'none' });
      }
    },
    async batchImportSchools() {
      const SCHOOLS = [
        '安徽亳州机电信息工程学校',
        '华佗中学',
        '古城中学',
        '油河中学',
        '沙土中学',
        '亳州市谯城区宏志中学',
        '龙扬中学',
        '龙德中学',
        '颜集中学',
        '谯城区城父镇树林学校',
        '谯城区十八里镇智达学校',
        '梅城中学',
        '五马中学',
        '淝河中学',
        '店集中学',
        '亳州市皖博学校',
        '芦庙中学',
        '谯城区十八里镇初级中学',
        '十河中学',
        '大杨中学',
        '亳州市第二十中学',
        '三官中学',
        '立德中学',
        '谯东中学',
        '张店中学',
        '泥店中学',
        '华佗文武学校',
        '亳州市双沟完全中学',
        '观堂中学',
        '观堂镇刘集中学',
        '亳州市谯城区古城镇铁佛学校',
        '新方中学',
        '亳州市第六中学',
        '亳州市德忠学校',
        '亳州市第四中学',
        '赵桥中学',
        '亳州市第十五中学',
        '魏岗中学',
        '亳州市第十七中学',
        '亳州市第七中学',
        '张集中学',
        '中心学校',
        '亳州市第十六中学',
        '亳州市第十一中学',
        '亳州市谯城区皖江学校',
        '亳州市培英中学',
        '牛集中学',
        '安溜中学',
        '亳州市第十二中学',
        '城父中学',
        '亳州市建安初级中学',
        '亳州市黉学中学',
        '亳州市第八中学',
        '亳州市风华中学',
      ];
      uni.showModal({
        title: '批量导入学校',
        content: `将导入 ${SCHOOLS.length} 所学校，已存在的会自动跳过，确认继续？`,
        success: async (res) => {
          if (!res.confirm) return;
          uni.showLoading({ title: '导入中...' });
          const userStore = useUserStore();
          let added = 0,
            skipped = 0,
            failed = 0;
          for (let i = 0; i < SCHOOLS.length; i++) {
            try {
              const r = await uniCloud.callFunction({
                name: 'sign-admin',
                data: {
                  action: 'addSchool',
                  openid: userStore.openid,
                  name: SCHOOLS[i],
                  sort_order: i + 1,
                },
              });
              if (r.result.code === 200) added++;
              else skipped++;
            } catch (e) {
              failed++;
            }
          }
          uni.hideLoading();
          uni.showModal({
            title: '导入完成',
            content: `新增 ${added} 所，跳过 ${skipped} 所（已存在），失败 ${failed} 所`,
            showCancel: false,
          });
          this.loadSchools();
        },
      });
    },
    deleteSchool(item) {
      uni.showModal({
        title: '确认删除',
        content: `确定删除「${item.name}」吗？`,
        success: async (res) => {
          if (res.confirm) {
            try {
              const userStore = useUserStore();
              await uniCloud.callFunction({
                name: 'sign-admin',
                data: {
                  action: 'deleteSchool',
                  openid: userStore.openid,
                  school_id: item._id,
                },
              });
              uni.showToast({ title: '删除成功', icon: 'success' });
              this.loadSchools();
            } catch (e) {
              uni.showToast({ title: '删除失败', icon: 'none' });
            }
          }
        },
      });
    },
  },
};
</script>
