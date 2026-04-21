<template>
  <view class="min-h-screen bg-gray-50">
    <!-- 基本信息 -->
    <view class="mx-3 mt-3 bg-white rounded-xl overflow-hidden">
      <!-- 姓名 -->
      <view class="form-row">
        <text class="form-label">
          姓名
          <text class="text-red-500">*</text>
        </text>
        <input
          class="form-input"
          v-model="form.name"
          placeholder="请输入真实姓名"
          maxlength="20"
        />
      </view>

      <!-- 个人照片（可选） -->
      <view class="form-row">
        <text class="form-label">个人照片（可选）</text>
        <view class="form-control">
          <view class="flex items-center justify-end">
            <text
              v-if="form.avatar_url"
              class="text-red-500 text-xs ml-3"
              @tap="clearAvatar"
            >
              删除
            </text>
          </view>
          <view class="flex justify-end mt-2">
            <image
              v-if="form.avatar_temp_url"
              class="avatar-preview"
              :src="form.avatar_temp_url"
              mode="aspectFill"
              @tap="previewAvatar"
            />
            <view v-else class="avatar-placeholder" @tap="chooseAvatar">
              <text class="text-gray-400 text-xs">未上传</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 性别 -->
      <view class="form-row">
        <text class="form-label">
          性别
          <text class="text-red-500">*</text>
        </text>
        <view class="form-control">
          <picker
            class="form-picker-wrap"
            :range="genderOptions"
            :range-key="'label'"
            :value="genderIndex"
            @change="onGenderChange"
          >
            <view class="form-picker">
              <text
                :class="form.gender ? 'text-gray-900' : 'text-gray-400'"
                class="text-sm"
              >
                {{
                  form.gender ? genderOptions[genderIndex].label : '请选择性别'
                }}
              </text>
              <text class="text-gray-400 text-sm ml-1">›</text>
            </view>
          </picker>
        </view>
      </view>

      <!-- 衣服尺码（暂不需要）
      <view class="form-row">
        <text class="form-label">
          衣服尺码
          <text class="text-red-500">*</text>
        </text>
        <view class="form-control">
          <picker
            class="form-picker-wrap"
            :range="sizeOptions"
            :range-key="'label'"
            :value="sizeIndex"
            @change="onSizeChange"
          >
            <view class="form-picker">
              <text
                :class="form.clothes_size ? 'text-gray-900' : 'text-gray-400'"
                class="text-sm"
              >
                {{
                  form.clothes_size
                    ? sizeOptions[sizeIndex].label
                    : '请选择衣服尺码'
                }}
              </text>
              <text class="text-gray-400 text-sm ml-1">›</text>
            </view>
          </picker>
        </view>
      </view>
      -->

      <!-- 学校 -->
      <view class="form-row" @tap="openSchoolPicker">
        <text class="form-label">
          学校
          <text class="text-red-500">*</text>
        </text>
        <view class="form-picker">
          <text :class="form.school ? 'text-gray-900' : 'text-gray-400'" class="text-sm">
            {{ form.school || '请选择学校' }}
          </text>
          <text class="text-gray-400 text-sm ml-1">›</text>
        </view>
      </view>

      <!-- 手机号 -->
      <view class="form-row">
        <text class="form-label">
          手机号
          <text class="text-red-500">*</text>
        </text>
        <input
          class="form-input"
          v-model="form.phone"
          placeholder="请输入手机号"
          type="number"
          maxlength="11"
        />
      </view>

      <!-- 身份证号 -->
      <view class="form-row">
        <text class="form-label">
          身份证号
          <text class="text-red-500">*</text>
        </text>
        <input
          class="form-input"
          v-model="form.id_card"
          placeholder="请输入18位身份证号"
          maxlength="18"
        />
      </view>

      <!-- 是否报考体育特长生 -->
      <view class="form-row">
        <text class="form-label">体育特长生</text>
        <view class="form-control flex justify-end">
          <switch
            :checked="form.is_sports_talent"
            @change="form.is_sports_talent = $event.detail.value"
            color="#3b82f6"
            style="transform: scale(0.8)"
          />
        </view>
      </view>
    </view>

    <!-- 必考项目 -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4">
      <view class="flex items-center mb-2">
        <view class="w-1 h-4 bg-blue-500 rounded-full mr-2"></view>
        <text class="text-gray-800 text-sm font-bold">必考项目</text>
      </view>
      <view v-if="form.gender" class="bg-blue-500 rounded-lg px-4 py-3">
        <text class="text-white text-sm font-medium">
          {{ requiredEventName }}
        </text>
      </view>
      <view v-else class="bg-gray-100 rounded-lg px-4 py-3">
        <text class="text-gray-400 text-sm">请先选择性别</text>
      </view>
    </view>

    <!-- 选考项目（多选） -->
    <view class="mx-3 mt-3 bg-white rounded-xl p-4">
      <view class="flex items-center mb-2">
        <view class="w-1 h-4 bg-blue-500 rounded-full mr-2"></view>
        <text class="text-gray-800 text-sm font-bold">选考项目</text>
        <text class="text-gray-400 font-normal text-xs ml-1">
          （必须选2项）
        </text>
      </view>
      <view class="flex flex-wrap">
        <view
          v-for="(item, index) in optionalEvents"
          :key="index"
          class="px-4 py-2 rounded-lg mr-2 mb-2 border-dashed border-2"
          :class="
            form.optional_events.includes(item)
              ? 'bg-blue-500 border-none'
              : 'bg-white border-gray-200'
          "
          @tap="toggleOptionalEvent(item)"
        >
          <text
            class="text-sm"
            :class="
              form.optional_events.includes(item)
                ? 'text-white'
                : 'text-gray-600'
            "
          >
            {{ item }}
          </text>
        </view>
      </view>
    </view>

    <!-- 已选项目汇总 -->
    <view v-if="form.gender" class="mx-3 mt-3 bg-white rounded-xl p-4">
      <view class="flex items-center mb-2">
        <view class="w-1 h-4 bg-blue-500 rounded-full mr-2"></view>
        <text class="text-gray-800 text-sm font-bold">已选报考项目</text>
      </view>
      <text class="text-blue-600 text-sm">{{ allSelectedText }}</text>
    </view>

    <!-- 学校搜索弹窗 -->
    <view v-if="schoolPickerVisible" class="school-picker-mask" @tap="schoolPickerVisible=false">
      <view class="school-picker-panel" @tap.stop>
        <view class="flex items-center justify-between px-4 pt-4 pb-3">
          <text class="text-gray-800 font-bold text-base">选择学校</text>
          <text class="text-blue-500 text-sm" @tap="schoolPickerVisible=false">关闭</text>
        </view>
        <view class="px-4 pb-3">
          <input
            class="school-search-input"
            placeholder="搜索学校名称"
            v-model="schoolSearchKeyword"
            :focus="schoolPickerVisible"
          />
        </view>
        <scroll-view scroll-y class="school-picker-list">
          <view v-if="filteredSchoolNames.length === 0" class="text-center py-8">
            <text class="text-gray-400 text-sm">未找到匹配学校</text>
          </view>
          <view
            v-for="name in filteredSchoolNames"
            :key="name"
            class="school-picker-item"
            :class="form.school === name ? 'school-picker-item-active' : ''"
            @tap="selectSchool(name)"
          >
            <text :class="form.school === name ? 'text-blue-600 font-medium' : 'text-gray-800'" class="text-sm">{{ name }}</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 提交按钮 -->
    <view class="mx-3 mt-4 mb-6">
      <button
        class="w-full bg-blue-500 text-white rounded-xl py-3 text-base font-medium"
        :class="submitting ? 'opacity-50' : ''"
        :disabled="submitting"
        @tap="handleSubmit"
      >
        {{ submitting ? '提交中...' : '确认报名' }}
      </button>
    </view>
  </view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';

export default {
  data() {
    return {
      form: {
        name: '',
        gender: '',
        clothes_size: '',
        school: '',
        phone: '',
        id_card: '',
        avatar_url: '',
        avatar_temp_url: '',
        optional_events: [],
        is_sports_talent: false,
      },
      genderOptions: [
        { label: '男', value: 'male' },
        { label: '女', value: 'female' },
      ],
      genderIndex: 0,

      schoolOptions: [],
      schoolIndex: 0,
      schoolPickerVisible: false,
      schoolSearchKeyword: '',
      requiredEvents: [],
      optionalEvents: [],
      commitmentSignatures: {
        personal_promise_signature: '',
        health_promise_signature: '',
        personal_guardian_signature: '',
        health_guardian_signature: '',
      },
      submitting: false,
    };
  },
  computed: {
    requiredEventName() {
      if (!this.requiredEvents.length) return '';
      if (this.requiredEvents.length === 1) return this.requiredEvents[0];
      const femaleMatch = this.requiredEvents.find((name) => String(name).includes('800'));
      const maleMatch = this.requiredEvents.find((name) => String(name).includes('1000'));
      if (this.form.gender === 'female') return femaleMatch || this.requiredEvents[0];
      return maleMatch || this.requiredEvents[0];
    },
    schoolNames() {
      return this.schoolOptions.map((s) => s.name);
    },
    filteredSchoolNames() {
      const kw = (this.schoolSearchKeyword || '').trim();
      if (!kw) return this.schoolNames;
      return this.schoolNames.filter((n) => n.includes(kw));
    },
    allSelectedText() {
      const items = [];
      if (this.requiredEventName) items.push(this.requiredEventName);
      items.push(...this.form.optional_events);
      return items.length > 0 ? items.join('、') : '暂未选择';
    },
  },
  onLoad() {
    this.checkLogin();
    this.loadEvents();
    this.loadSchools();
    this.loadCommitmentSignatures();
  },
  onShow() {
    this.loadCommitmentSignatures();
  },
  methods: {
    async checkLogin() {
      const userStore = useUserStore();
      if (!userStore.isLoggedIn) {
        try {
          await userStore.login();
        } catch (e) {
          console.error('静默登录失败:', e);
          uni.showToast({ title: '登录失败，请重试', icon: 'none' });
        }
      }
    },
    loadCommitmentSignatures() {
      const cached = uni.getStorageSync('register_commitment_signatures') || {};
      this.commitmentSignatures = {
        personal_promise_signature: cached.personal_promise_signature || '',
        health_promise_signature: cached.health_promise_signature || '',
        personal_guardian_signature: cached.personal_guardian_signature || '',
        health_guardian_signature: cached.health_guardian_signature || '',
      };
    },
    async loadEvents() {
      try {
        const db = uniCloud.database();
        const res = await db
          .collection('sign-events')
          .where({ status: 'active' })
          .orderBy('sort_order', 'asc')
          .get();
        const rows = res.result.data || [];
        this.requiredEvents = rows.filter((e) => !!e.is_required).map((e) => e.name).filter(Boolean);
        this.optionalEvents = rows.filter((e) => !e.is_required).map((e) => e.name).filter(Boolean);
        this.form.optional_events = (this.form.optional_events || []).filter((name) =>
          this.optionalEvents.includes(name)
        );
      } catch (e) {
        this.requiredEvents = [];
        this.optionalEvents = [];
        console.log('加载项目列表跳过');
      }
    },
    async loadSchools() {
      try {
        const db = uniCloud.database();
        const res = await db
          .collection('sign-schools')
          .where({ status: 'active' })
          .orderBy('sort_order', 'asc')
          .get();
        this.schoolOptions = res.result.data || [];
      } catch (e) {
        console.log('加载学校列表跳过');
      }
    },
    onGenderChange(e) {
      this.genderIndex = e.detail.value;
      this.form.gender = this.genderOptions[this.genderIndex].value;
    },

    onSchoolChange(e) {
      this.schoolIndex = e.detail.value;
      this.form.school = this.schoolNames[this.schoolIndex] || '';
    },
    openSchoolPicker() {
      this.schoolSearchKeyword = '';
      this.schoolPickerVisible = true;
    },
    selectSchool(name) {
      this.form.school = name;
      this.schoolPickerVisible = false;
    },
    toggleOptionalEvent(item) {
      const idx = this.form.optional_events.indexOf(item);
      if (idx > -1) {
        this.form.optional_events.splice(idx, 1);
      } else {
        if (this.form.optional_events.length >= 2) {
          uni.showToast({ title: '选考项目必须选择2项', icon: 'none' });
          return;
        }
        this.form.optional_events.push(item);
      }
    },
    chooseAvatar() {
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: async (res) => {
          const filePath = res.tempFilePaths[0];
          if (!filePath) return;
          uni.showLoading({ title: '上传中...' });
          try {
            const uploadRes = await uniCloud.uploadFile({
              filePath,
              cloudPath: `avatars/avatar_${Date.now()}.jpg`,
            });
            this.form.avatar_url = uploadRes.fileID || '';
            this.form.avatar_temp_url = filePath;
            uni.hideLoading();
            uni.showToast({ title: '上传成功', icon: 'success' });
          } catch (e) {
            uni.hideLoading();
            console.error('上传头像失败:', e);
            uni.showToast({ title: '上传失败', icon: 'none' });
          }
        },
      });
    },
    previewAvatar() {
      if (!this.form.avatar_temp_url && !this.form.avatar_url) return;
      const current = this.form.avatar_temp_url || this.form.avatar_url;
      uni.previewImage({
        urls: [current],
        current,
      });
    },
    clearAvatar() {
      this.form.avatar_url = '';
      this.form.avatar_temp_url = '';
    },
    validateForm() {
      const { name, gender, school } = this.form;
      const phone = String(this.form.phone || '').replace(/\D/g, '');
      this.form.phone = phone;
      const id_card = String(this.form.id_card || '').trim().toUpperCase();
      this.form.id_card = id_card;
      if (!name || !name.trim()) {
        uni.showToast({ title: '请输入姓名', icon: 'none' });
        return false;
      }
      if (!gender) {
        uni.showToast({ title: '请选择性别', icon: 'none' });
        return false;
      }

      if (!school || !school.trim()) {
        uni.showToast({ title: '请输入学校', icon: 'none' });
        return false;
      }
      if (!phone || phone.length !== 11) {
        uni.showToast({ title: '手机号必须为11位', icon: 'none' });
        return false;
      }
      if (!/^1[3-9]\d{9}$/.test(phone)) {
        uni.showToast({ title: '请输入正确的手机号', icon: 'none' });
        return false;
      }
      if (!id_card || id_card.length !== 18) {
        uni.showToast({ title: '身份证号必须为18位', icon: 'none' });
        return false;
      }
     
      if (!this.requiredEventName) {
        uni.showToast({ title: '未加载到必考项目，请稍后重试', icon: 'none' });
        return false;
      }
      if (this.form.optional_events.length !== 2) {
        uni.showToast({ title: '选考项目必须选择2项', icon: 'none' });
        return false;
      }
      return true;
    },
    async handleSubmit() {
      if (!this.validateForm()) return;
      if (this.submitting) return;

      const userStore = useUserStore();
      if (!userStore.isLoggedIn) {
        uni.showToast({ title: '请先登录', icon: 'none' });
        return;
      }

      this.submitting = true;

      if (
        !this.commitmentSignatures.personal_promise_signature ||
        !this.commitmentSignatures.health_promise_signature ||
        !this.commitmentSignatures.personal_guardian_signature ||
        !this.commitmentSignatures.health_guardian_signature
      ) {
        uni.showToast({ title: '请先完成本人及监护人签名', icon: 'none' });
        this.submitting = false;
        setTimeout(() => {
          uni.navigateTo({ url: '/pages/register/confirm' });
        }, 300);
        return;
      }

      // 构建报考项目名称
      const allEvents = [this.requiredEventName, ...this.form.optional_events];
      const eventName = allEvents.join('、');

      try {
        // 检查是否重复报名
        const checkRes = await uniCloud.callFunction({
          name: 'sign-register',
          data: {
            action: 'checkDuplicate',
            id_card: this.form.id_card,
          },
        });
        if (checkRes.result.code === 200 && checkRes.result.data.isDuplicate) {
          const reg = checkRes.result.data.registration;
          uni.showModal({
            title: '提示',
            content: `该身份证号已报名，准考证号：${reg.ticket_no}`,
            showCancel: false,
          });
          this.submitting = false;
          return;
        }

        // 提交报名
        const res = await uniCloud.callFunction({
          name: 'sign-register',
          data: {
            action: 'submit',
            openid: userStore.userInfo.openid,
            name: this.form.name,
            gender: this.form.gender,
            school: this.form.school,
            phone: this.form.phone,
            id_card: this.form.id_card,
            avatar_url: this.form.avatar_url,
            required_event: this.requiredEventName,
            optional_events: this.form.optional_events,
            event_name: eventName,
            is_sports_talent: this.form.is_sports_talent,
            personal_promise_signature:
              this.commitmentSignatures.personal_promise_signature,
            health_promise_signature:
              this.commitmentSignatures.health_promise_signature,
            personal_guardian_signature:
              this.commitmentSignatures.personal_guardian_signature,
            health_guardian_signature:
              this.commitmentSignatures.health_guardian_signature,
          },
        });

        const result = res.result;
        if (result.code === 200) {
          uni.removeStorageSync('register_commitment_signatures');
          const data = encodeURIComponent(JSON.stringify(result.data));
          uni.redirectTo({
            url: `/pages/register/result?data=${data}`,
          });
        } else if (result.code === 409) {
          uni.showModal({
            title: '提示',
            content: result.message,
            showCancel: false,
          });
        } else {
          uni.showToast({ title: result.message || '报名失败', icon: 'none' });
        }
      } catch (e) {
        console.error('报名失败:', e);
        uni.showToast({ title: '网络错误，请重试', icon: 'none' });
      } finally {
        this.submitting = false;
      }
    },
  },
};
</script>

<style>
.form-row {
  display: flex;
  align-items: center;
  padding: 28rpx 32rpx;
  border-bottom: 1rpx solid #f3f4f6;
}
.form-row:last-child {
  border-bottom: none;
}
.form-label {
  width: 160rpx;
  font-size: 28rpx;
  color: #374151;
  flex-shrink: 0;
}
.form-control {
  flex: 1;
}
.form-input {
  flex: 1;
  font-size: 28rpx;
  color: #111827;
  text-align: right;
}
.form-picker-wrap {
  display: block;
  width: 100%;
}
.form-picker {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}
.avatar-preview {
  width: 120rpx;
  height: 160rpx;
  border-radius: 12rpx;
  background: #f3f4f6;
}
.avatar-placeholder {
  width: 120rpx;
  height: 160rpx;
  border-radius: 12rpx;
  background: #f9fafb;
  border: 1rpx dashed #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
}
.school-picker-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
}
.school-picker-panel {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
}
.school-search-input {
  width: 100%;
  height: 72rpx;
  line-height: 72rpx;
  background: #f3f4f6;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  color: #111827;
  box-sizing: border-box;
}
.school-picker-list {
  height: 700rpx;
}
.school-picker-item {
  padding: 28rpx 32rpx;
  border-bottom: 1rpx solid #f9fafb;
}
.school-picker-item-active {
  background: #eff6ff;
}
</style>
