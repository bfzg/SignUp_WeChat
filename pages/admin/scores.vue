<template>
	<view class="min-h-screen bg-gray-50">
		<view class="bg-white p-3">
			<view class="flex items-center mb-3">
				<text class="flex-1 text-gray-800 font-bold text-base">成绩管理</text>
				<view class="bg-red-500 rounded-lg px-3 py-2 mr-2" :class="clearing ? 'opacity-50' : ''" @tap="handleClearScores">
					<text class="text-white text-xs">{{ clearing ? '清空中...' : '清空成绩' }}</text>
				</view>
				<view class="bg-green-500 rounded-lg px-3 py-2 mr-2" @tap="handleImport">
					<text class="text-white text-xs">导入Excel</text>
				</view>
				<view class="bg-orange-500 rounded-lg px-3 py-2" @tap="handleExportStudents">
					<text class="text-white text-xs">导出学生</text>
				</view>
			</view>
			<view class="flex items-center bg-gray-100 rounded-lg px-3 py-2">
				<text class="iconfont icon-search text-gray-400 text-sm mr-2"></text>
				<input
					class="flex-1 text-sm"
					placeholder="搜索准考证号或姓名"
					v-model="keyword"
					@confirm="searchScores"
					confirm-type="search"
				/>
				<text v-if="keyword" class="text-gray-400 text-xs ml-2" @tap="clearSearch">清除</text>
			</view>
		</view>

		<view class="px-3 py-2 flex items-center">
			<text class="text-gray-400 text-xs flex-1">共 {{ total }} 名学生</text>
		</view>

		<view class="px-3">
			<view v-if="loading" class="text-center py-8">
				<text class="text-gray-400 text-sm">加载中...</text>
			</view>
			<view v-else-if="scores.length === 0" class="text-center py-8">
				<text class="text-gray-400 text-sm">暂无成绩数据</text>
			</view>
			<view v-else>
				<view v-for="item in scores" :key="item._id" class="bg-white rounded-xl p-4 mb-3">
					<view class="flex items-center mb-1">
						<text class="text-gray-800 text-sm font-medium">{{ item.name || '-' }}</text>
						<text class="text-gray-400 text-xs ml-2">{{ item.ticket_no || '-' }}</text>
					</view>
					<text class="text-gray-500 text-xs block">{{ item.school || '-' }} · {{ item.gender_text || '-' }} · {{ item.phone || '-' }}</text>

					<view class="mt-3 border-t border-gray-100 pt-2">
						<view
							v-for="(slot, idx) in (item.event_slots || [])"
							:key="`${item._id || item.ticket_no}_${idx}`"
							class="flex items-center justify-between py-1"
						>
							<text class="text-gray-600 text-xs">{{ slot.event_name || `项目${idx + 1}` }}</text>
							<view class="flex items-center">
								<text class="text-gray-700 text-xs mr-3">成绩：{{ slot.score || '-' }}</text>
								<text class="text-blue-600 text-xs">分数：{{ slot.points || '-' }}</text>
							</view>
						</view>
					</view>
				</view>
			</view>
		</view>

		<view v-if="scores.length > 0 && scores.length < total" class="text-center py-4" @tap="loadMore">
			<text class="text-blue-500 text-xs">加载更多</text>
		</view>

		<view v-if="importResultVisible" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" @tap="importResultVisible = false">
			<view class="bg-white rounded-xl p-4 mx-6 w-full" style="max-height: 70vh;" @tap.stop>
				<text class="block text-gray-800 font-bold text-base mb-3">导入结果</text>
				<view class="mb-3">
					<text class="text-green-600 text-sm block">成功：{{ importResult.successCount }} 条</text>
					<text class="text-red-500 text-sm block mt-1">失败：{{ importResult.failCount }} 条</text>
				</view>
				<view v-if="importResult.failDetails && importResult.failDetails.length > 0" class="mb-3">
					<text class="text-gray-600 text-xs mb-2 block">失败详情：</text>
					<scroll-view scroll-y class="max-h-72">
						<view v-for="(fail, idx) in importResult.failDetails" :key="idx" class="bg-red-50 rounded-lg p-2 mb-1">
							<text class="text-red-600 text-xs">第{{ fail.row }}行 [{{ fail.ticket_no }}]：{{ fail.reason }}</text>
						</view>
					</scroll-view>
				</view>
				<view class="text-center py-2 bg-blue-500 rounded-lg" @tap="importResultVisible = false">
					<text class="text-white text-sm">确定</text>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { useUserStore } from '@/services/store/user.js';
import * as XLSX from 'xlsx';

export default {
	data() {
		return {
			scores: [],
			loading: true,
			total: 0,
			page: 1,
			pageSize: 20,
			keyword: '',
			clearing: false,
			importResultVisible: false,
			importResult: {
				successCount: 0,
				failCount: 0,
				failDetails: []
			}
		};
	},
	onLoad() {
		this.loadScores();
	},
	methods: {
		async loadScores() {
			this.loading = true;
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'listScores',
						openid: userStore.openid,
						page: this.page,
						pageSize: this.pageSize,
						keyword: this.keyword || undefined
					}
				});
				if (res.result.code === 200) {
					if (this.page === 1) {
						this.scores = res.result.data.list || [];
					} else {
						this.scores = this.scores.concat(res.result.data.list || []);
					}
					this.total = res.result.data.total || 0;
				}
			} catch (e) {
				console.error(e);
				uni.showToast({ title: '加载失败', icon: 'none' });
			}
			this.loading = false;
		},
		searchScores() {
			this.page = 1;
			this.loadScores();
		},
		clearSearch() {
			this.keyword = '';
			this.page = 1;
			this.loadScores();
		},
		loadMore() {
			this.page++;
			this.loadScores();
		},
		handleClearScores() {
			if (this.clearing) return;
			uni.showModal({
				title: '确认清空',
				content: '将清空所有已导入成绩，此操作不可恢复。是否继续？',
				success: (firstRes) => {
					if (!firstRes.confirm) return;
					uni.showModal({
						title: '二次确认',
						content: '请再次确认：是否立即清空全部成绩数据？',
						success: async (secondRes) => {
							if (!secondRes.confirm) return;
							this.clearing = true;
							uni.showLoading({ title: '清空中...' });
							try {
								const userStore = useUserStore();
								const res = await uniCloud.callFunction({
									name: 'sign-admin',
									data: {
										action: 'clearScores',
										openid: userStore.openid
									}
								});
								uni.hideLoading();
								if (res.result.code === 200) {
									uni.showToast({ title: '成绩已清空', icon: 'success' });
									this.page = 1;
									this.scores = [];
									this.total = 0;
									this.loadScores();
								} else {
									uni.showToast({ title: res.result.message || '清空失败', icon: 'none' });
								}
							} catch (e) {
								uni.hideLoading();
								console.error('清空成绩失败:', e);
								uni.showToast({ title: '清空失败', icon: 'none' });
							}
							this.clearing = false;
						}
					});
				}
			});
		},
		handleImport() {
			// #ifdef MP-WEIXIN
			uni.chooseMessageFile({
				count: 1,
				type: 'file',
				extension: ['.xlsx', '.xls'],
				success: (res) => {
					if (res.tempFiles && res.tempFiles.length > 0) {
						const file = res.tempFiles[0];
						this.parseExcel(file.path || file.tempFilePath || '');
					}
				},
				fail: () => {
					uni.showToast({ title: '请选择Excel文件', icon: 'none' });
				}
			});
			// #endif
			// #ifndef MP-WEIXIN
			uni.showToast({ title: '请在微信小程序中使用导入功能', icon: 'none' });
			// #endif
		},
		parseExcel(filePath) {
			if (!filePath) {
				uni.showToast({ title: '文件路径无效', icon: 'none' });
				return;
			}
			uni.showLoading({ title: '解析中...' });
			const fs = uni.getFileSystemManager();
			fs.readFile({
				filePath,
				encoding: 'base64',
				success: (res) => {
					try {
						const raw = res.data;
						if (typeof raw !== 'string' || !raw) {
							throw new Error('不支持的文件数据类型');
						}
						const workbook = XLSX.read(raw, { type: 'base64' });
						const sheetName = workbook.SheetNames[0];
						const sheet = workbook.Sheets[sheetName];
						const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

						if (jsonData.length === 0) {
							uni.hideLoading();
							uni.showToast({ title: 'Excel文件为空', icon: 'none' });
							return;
						}

						const normalizeKey = (key) =>
							String(key || '')
								.trim()
								.replace(/\s+/g, '')
								.toLowerCase();

						const toRowEntries = (row) =>
							Object.keys(row || {}).map((rawKey) => ({
								rawKey,
								normKey: normalizeKey(rawKey),
								value: row[rawKey],
							}));

						const pickCell = (entries, aliases) => {
							const aliasSet = new Set(aliases.map(normalizeKey));
							for (const item of entries) {
								if (!aliasSet.has(item.normKey)) continue;
								if (item.value === undefined || item.value === null) return '';
								return String(item.value).trim();
							}
							return '';
						};

						const firstEntries = toRowEntries(jsonData[0]);
						const hasLongFormat = firstEntries.some((e) =>
							new Set(['项目名称', 'event_name']).has(e.rawKey) ||
							new Set(['项目名称', 'event_name'].map(normalizeKey)).has(e.normKey)
						);

						const slotDefs = [
							{
								eventAliases: ['一类项目', '项目1', '项目一', 'event1'],
								scoreAliases: ['成绩', 'score', 'score1'],
								pointsAliases: ['分数', 'points', 'point', 'points1']
							},
							{
								eventAliases: ['二类项目', '项目2', '项目二', 'event2'],
								scoreAliases: ['成绩1', '成绩_1', 'score2'],
								pointsAliases: ['分数1', '分数_1', 'points2']
							},
							{
								eventAliases: ['三类项目', '项目3', '项目三', 'event3'],
								scoreAliases: ['成绩2', '成绩_2', 'score3'],
								pointsAliases: ['分数2', '分数_2', 'points3']
							}
						];
						const hasThreeSlotFormat = firstEntries.some((e) =>
							slotDefs.some((slot) => slot.eventAliases.map(normalizeKey).includes(e.normKey))
						);

						let scores = [];
						if (hasLongFormat) {
							scores = jsonData.map((row) => {
								const entries = toRowEntries(row);
								return {
									ticket_no: pickCell(entries, ['准考证号', 'ticket_no']),
									name: pickCell(entries, ['姓名', 'name']),
									event_name: pickCell(entries, ['项目名称', 'event_name']),
									score: pickCell(entries, ['成绩', 'score']),
									points: pickCell(entries, ['分数', 'points', 'point']),
									remark: pickCell(entries, ['备注', 'remark'])
								};
							});
						} else if (hasThreeSlotFormat) {
							jsonData.forEach((row) => {
								const entries = toRowEntries(row);
								const ticketNo = pickCell(entries, ['准考证号', '考号', 'ticket_no']);
								const name = pickCell(entries, ['姓名', 'name']);
								const remark = pickCell(entries, ['备注', 'remark']);

								slotDefs.forEach((slot) => {
									const eventName = pickCell(entries, slot.eventAliases);
									if (!eventName) return;
									scores.push({
										ticket_no: ticketNo,
										name,
										event_name: eventName,
										score: pickCell(entries, slot.scoreAliases),
										points: pickCell(entries, slot.pointsAliases),
										remark
									});
								});
							});
						} else {
							const baseFields = new Set([
								normalizeKey('准考证号'),
								normalizeKey('考号'),
								normalizeKey('ticket_no'),
								normalizeKey('姓名'),
								normalizeKey('name'),
								normalizeKey('学校'),
								normalizeKey('性别'),
								normalizeKey('手机号'),
								normalizeKey('体育特长生'),
								normalizeKey('备注'),
								normalizeKey('remark')
							]);
							const eventColumns = firstEntries
								.filter((e) => !baseFields.has(e.normKey))
								.map((e) => e.rawKey)
								.filter(Boolean);

							jsonData.forEach((row) => {
								const entries = toRowEntries(row);
								const ticketNo = pickCell(entries, ['准考证号', '考号', 'ticket_no']);
								const name = pickCell(entries, ['姓名', 'name']);
								const remark = pickCell(entries, ['备注', 'remark']);

								eventColumns.forEach((eventCol) => {
									const scoreVal = row[eventCol] === undefined || row[eventCol] === null ? '' : String(row[eventCol]).trim();
									if (!scoreVal) return;
									scores.push({
										ticket_no: ticketNo,
										name,
										event_name: String(eventCol).trim(),
										score: scoreVal,
										points: '',
										remark
									});
								});
							});
						}

						uni.hideLoading();
						this.confirmImport(scores);
					} catch (e) {
						uni.hideLoading();
						console.error('Excel解析失败:', e);
						uni.showToast({ title: 'Excel解析失败', icon: 'none' });
					}
				},
				fail: () => {
					uni.hideLoading();
					uni.showToast({ title: '文件读取失败', icon: 'none' });
				}
			});
		},
		confirmImport(scores) {
			uni.showModal({
				title: '确认导入',
				content: `共解析到 ${scores.length} 条成绩数据，确认导入？`,
				success: async (res) => {
					if (res.confirm) {
						await this.doImport(scores);
					}
				}
			});
		},
		async doImport(scores) {
			uni.showLoading({ title: '导入中...' });
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'importScores',
						openid: userStore.openid,
						scores
					}
				});
				uni.hideLoading();
				if (res.result.code === 200) {
					this.importResult = res.result.data;
					this.importResultVisible = true;
					this.page = 1;
					this.loadScores();
				} else {
					uni.showToast({ title: res.result.message, icon: 'none' });
				}
			} catch (e) {
				uni.hideLoading();
				console.error('导入失败:', e);
				uni.showToast({ title: '导入失败', icon: 'none' });
			}
		},
		async handleExportStudents() {
			uni.showLoading({ title: '导出中...' });
			try {
				const userStore = useUserStore();
				const res = await uniCloud.callFunction({
					name: 'sign-admin',
					data: {
						action: 'exportStudents',
						openid: userStore.openid
					}
				});
				uni.hideLoading();
				if (res.result.code === 200) {
					const { headers, rows, total } = res.result.data;
					if (!rows || total === 0) {
						uni.showToast({ title: res.result.message || '暂无数据可导出', icon: 'none' });
						return;
					}
					const sheetData = [headers];
					rows.forEach((row) => {
						sheetData.push(Array.isArray(row) ? row : headers.map((h) => row[h] || ''));
					});
					const ws = XLSX.utils.aoa_to_sheet(sheetData);
					const wb = XLSX.utils.book_new();
					XLSX.utils.book_append_sheet(wb, ws, '学生成绩');
					const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' });

					try {
						const buf = new ArrayBuffer(wbout.length);
						const view = new Uint8Array(buf);
						for (let i = 0; i < wbout.length; i++) {
							view[i] = wbout.charCodeAt(i) & 0xFF;
						}
						const filePath = `${wx.env.USER_DATA_PATH}/学生成绩导出.xlsx`;
						const fs = uni.getFileSystemManager();
						fs.writeFileSync(filePath, buf);
						uni.openDocument({
							filePath,
							showMenu: true,
							fail: () => {
								uni.showToast({ title: '打开文件失败', icon: 'none' });
							}
						});
					} catch (fileErr) {
						console.error('文件写入失败，回退到剪贴板:', fileErr);
						const csvRows = [headers.join(',')];
						rows.forEach((row) => {
							const values = Array.isArray(row) ? row : headers.map((h) => row[h] || '');
							csvRows.push(values.map((cell) => {
								const v = String(cell || '');
								return v.includes(',') || v.includes('"') ? '"' + v.replace(/"/g, '""') + '"' : v;
							}).join(','));
						});
						uni.setClipboardData({
							data: csvRows.join('\n'),
							success: () => {
								uni.showModal({
									title: '已复制到剪贴板',
									content: `当前环境不支持直接导出文件，已将 ${total} 名学生数据复制到剪贴板，请粘贴到电脑Excel中保存。`,
									showCancel: false
								});
							}
						});
					}
				} else {
					uni.showToast({ title: res.result.message || '导出失败', icon: 'none' });
				}
			} catch (e) {
				uni.hideLoading();
				console.error('导出失败:', e);
				uni.showToast({ title: '导出失败', icon: 'none' });
			}
		}
	}
};
</script>

<style>
</style>
