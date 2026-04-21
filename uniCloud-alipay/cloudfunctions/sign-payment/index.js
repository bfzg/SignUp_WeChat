'use strict';
const db = uniCloud.database();
const registrationsCollection = db.collection('sign-registrations');
const eventsCollection = db.collection('sign-events');
const usersCollection = db.collection('sign-users');
const settingsCollection = db.collection('sign-settings');
const createConfig = require('uni-config-center');
const uniConfig = createConfig({ pluginId: 'sign-system' });

function normalizeEventList(input) {
  if (Array.isArray(input)) {
    return input.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof input === 'string') {
    return input
      .split(/[、,，;；\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function extractSelectedEventNames(registration) {
  const required = String(registration.required_event || '').trim();
  const optional = normalizeEventList(registration.optional_events);
  const fromEventName = normalizeEventList(registration.event_name);
  const merged = [required, ...optional, ...fromEventName].filter(Boolean);
  return [...new Set(merged)];
}

function normalizeFeeToFen(feeRaw) {
  const num = Number(feeRaw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (Number.isInteger(num)) return num;
  return Math.round(num * 100);
}

function getWechatConfig() {
  const config = uniConfig.config() || {};
  const wechat = config.wechat || {};
  return {
    appid: String(wechat.appid || '').trim(),
    secret: String(wechat.secret || '').trim(),
    mchId: String(wechat.mchId || '').trim(),
    apiKey: String(wechat.apiKey || '').trim(),
    notifyUrl: String(wechat.notifyUrl || '').trim(),
    subscribeTemplateId: String(wechat.subscribeTemplateId || '').trim(),
  };
}

const crypto = require('crypto');
let tokenCache = {
  value: '',
  expireAt: 0,
};

exports.main = async (event, context) => {
  // 微信支付回调：URL化时直接 POST XML，没有 action 字段
  if (event.httpMethod === 'POST' && event.body && !event.action) {
    try {
      return await notify(event);
    } catch (error) {
      console.error('notify error:', error);
      return '<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[SERVER_ERROR]]></return_msg></xml>';
    }
  }

  const action = event.action;

  try {
    switch (action) {
      case 'createOrder':
        return await createOrder(event);
      case 'getSubscribeConfig':
        return await getSubscribeConfig();
      case 'testPaymentSubscribe':
        return await testPaymentSubscribe(event);
      case 'notify':
        return await notify(event);
      case 'queryOrder':
        return await queryOrder(event);
      case 'mockPay':
        return await mockPay(event);
      default:
        return { code: 400, message: '未识别的操作类型' };
    }
  } catch (error) {
    console.error('sign-payment error:', error);
    return { code: 500, message: '服务器错误', error: error.message };
  }
};

async function getSubscribeConfig() {
  const { subscribeTemplateId } = getWechatConfig();
  return {
    code: 200,
    data: {
      template_id: subscribeTemplateId || '',
    },
  };
}

function formatDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}:${s}`;
}

function formatTemplateDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}

function formatTemplateDateFromRaw(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  // 支持如：2026年4月19日 上午8:00 / 2026-04-19 08:00 / 2026/04/19 08:00
  const normalized = raw
    .replace(/年/g, '-')
    .replace(/月/g, '-')
    .replace(/日/g, ' ')
    .replace(/\//g, '-')
    .replace(/上午/g, ' ')
    .replace(/下午/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const direct = new Date(normalized);
  if (!Number.isNaN(direct.getTime())) {
    return formatTemplateDate(direct.getTime());
  }

  const m = normalized.match(/(\d{4})-(\d{1,2})-(\d{1,2})\s*(\d{1,2}):(\d{1,2})/);
  if (!m) return '';
  const y = m[1];
  const mm = String(m[2]).padStart(2, '0');
  const dd = String(m[3]).padStart(2, '0');
  const hh = String(m[4]).padStart(2, '0');
  const mi = String(m[5]).padStart(2, '0');
  return `${y}-${mm}-${dd} ${hh}:${mi}`;
}

async function getPaymentNotifySettings() {
  const keys = ['event_title', 'event_location', 'event_date'];
  const res = await settingsCollection.where({ key: db.command.in(keys) }).get();
  const map = {};
  (res.data || []).forEach((item) => {
    map[item.key] = item.value;
  });
  return {
    event_title: map.event_title || '',
    event_location: map.event_location || '',
    event_date: map.event_date || '',
  };
}

function clipTemplateText(val, maxLen) {
  const text = String(val || '').trim();
  if (!maxLen || text.length <= maxLen) return text;
  return text.slice(0, maxLen);
}

function extractTemplateKeysFromContent(content) {
  if (!content) return [];
  const keys = [];
  const reg = /\{\{\s*([a-zA-Z]+\d+)\.DATA\s*\}\}/g;
  let m = reg.exec(content);
  while (m) {
    if (m[1]) keys.push(m[1]);
    m = reg.exec(content);
  }
  return [...new Set(keys)];
}

async function getTemplateKeys(accessToken, templateId) {
  try {
    const listRes = await uniCloud.httpclient.request(
      `https://api.weixin.qq.com/wxaapi/newtmpl/gettemplate?access_token=${accessToken}`,
      {
        method: 'GET',
        dataType: 'json',
      }
    );
    const body = listRes.data || {};
    const list = body.data || [];
    const tpl = list.find((item) => item && item.priTmplId === templateId);
    if (!tpl) {
      console.log('template not found in gettemplate list:', templateId);
      return [];
    }
    const keys = extractTemplateKeysFromContent(tpl.content || '');
    console.log(
      'template keys from content:',
      JSON.stringify({ templateId, content: tpl.content || '', keys })
    );
    return keys;
  } catch (e) {
    console.error('getTemplateKeys failed:', e);
    return [];
  }
}

async function getAccessToken(appid, secret) {
  if (tokenCache.value && tokenCache.expireAt > Date.now() + 60 * 1000) {
    return tokenCache.value;
  }
  const tokenRes = await uniCloud.httpclient.request(
    'https://api.weixin.qq.com/cgi-bin/token',
    {
      method: 'GET',
      data: {
        grant_type: 'client_credential',
        appid,
        secret,
      },
      dataType: 'json',
    }
  );
  const data = tokenRes.data || {};
  if (!data.access_token) {
    throw new Error(data.errmsg || '获取access_token失败');
  }
  tokenCache = {
    value: data.access_token,
    expireAt: Date.now() + (Number(data.expires_in || 7200) - 120) * 1000,
  };
  return tokenCache.value;
}

function parseFieldMap(raw) {
  if (!raw) {
    return {
      event: 'thing1',
      location: 'thing2',
      name: 'name3',
      time: 'date4',
      remark: 'thing7',
    };
  }
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return {
      event: parsed.event || 'thing1',
      location: parsed.location || 'thing2',
      name: parsed.name || 'name3',
      time: parsed.time || 'date4',
      remark: parsed.remark || 'thing7',
    };
  } catch (e) {
    return {
      event: 'thing1',
      location: 'thing2',
      name: 'name3',
      time: 'date4',
      remark: 'thing7',
    };
  }
}

async function isAdmin(openid) {
  if (!openid) return false;
  const userRes = await usersCollection.where({ openid }).get();
  if (!userRes.data || userRes.data.length === 0) return false;
  return userRes.data[0].role === 'admin';
}

async function testPaymentSubscribe(event) {
  const { openid, registration_id, ticket_no } = event;
  if (!(await isAdmin(openid))) {
    return { code: 403, message: '无权限操作' };
  }

  let registration = null;
  if (registration_id) {
    const regRes = await registrationsCollection.doc(registration_id).get();
    registration =
      regRes.data && regRes.data.length > 0 ? regRes.data[0] : null;
  } else if (ticket_no) {
    const regRes = await registrationsCollection
      .where({ ticket_no: String(ticket_no) })
      .get();
    registration =
      regRes.data && regRes.data.length > 0 ? regRes.data[0] : null;
  } else {
    return { code: 400, message: '请提供准考证号或报名记录ID' };
  }

  if (!registration) {
    return { code: 404, message: '未找到报名记录' };
  }

  const sendResult = await trySendPaymentSubscribe(registration, {
    force: true,
    markSent: false,
    minimalTest: true,
  });
  if (sendResult.sent) {
    return { code: 200, message: '测试通知发送成功' };
  }
  if (sendResult.errcode === 43101) {
    return {
      code: 409,
      message: '用户未接受订阅消息（一次性订阅需先在小程序端授权）',
    };
  }
  return { code: 500, message: sendResult.message || '测试通知发送失败' };
}

async function trySendPaymentSubscribe(registration, options = {}) {
  const force = !!options.force;
  const markSent = options.markSent !== false;
  const minimalTest = !!options.minimalTest;
  if (!registration || !registration._id || !registration.openid) return;
  if (!force && registration.payment_notice_sent) {
    return { sent: false, skipped: true, message: '通知已发送过' };
  }

  const { subscribeTemplateId: templateId, appid, secret } = getWechatConfig();
  if (!templateId || !appid || !secret) {
    const missing = [];
    if (!templateId) missing.push('template_id');
    if (!appid) missing.push('appid');
    if (!secret) missing.push('secret');
    return {
      sent: false,
      message: `通知配置不完整: 缺少 ${missing.join(', ')}`,
    };
  }

  const fieldMap = parseFieldMap(null);
  const settings = await getPaymentNotifySettings();
  const payTime = formatDateTime(registration.payment_time || Date.now());
  const competitionTime =
    formatTemplateDateFromRaw(settings.event_date) ||
    formatTemplateDate(registration.payment_time || Date.now());
  const page = 'pages/ticket/ticket';
  const eventText = clipTemplateText(
    minimalTest ? '测试' : settings.event_title || registration.event_name || '赛事报名',
    20
  );
  const locationText = clipTemplateText(
    minimalTest ? '测试' : settings.event_location || '比赛场馆',
    20
  );
  const nameText = clipTemplateText(
    minimalTest ? '测试' : registration.name || '测试用户',
    10
  );
  const timeText = clipTemplateText(competitionTime || payTime, 20);
  const remarkText = clipTemplateText(
    minimalTest ? '测试' : '加13731816447微信接收赛事信息',
    20
  );

  const data = {};
  data[fieldMap.event] = { value: eventText };
  data[fieldMap.location] = { value: locationText };
  data[fieldMap.name] = { value: nameText };
  data[fieldMap.time] = { value: timeText };
  data[fieldMap.remark] = { value: remarkText };
  const sendPayload = {
    touser: registration.openid,
    template_id: templateId,
    data,
  };
  if (!minimalTest) {
    sendPayload.page = page;
    sendPayload.miniprogram_state = 'trial';
    //TODO 上线修改 sendPayload.miniprogram_state = 'formal';
  }
  console.log(
    'subscribe send payload:',
    JSON.stringify({
      touser: registration.openid,
      template_id: templateId,
      page: sendPayload.page || '',
      data,
      miniprogram_state: sendPayload.miniprogram_state || '',
      minimalTest,
    })
  );

  try {
    const accessToken = await getAccessToken(appid, secret);
    let requestPayload = sendPayload;
    if (minimalTest) {
      const templateKeys = await getTemplateKeys(accessToken, templateId);
      const MINIMAL_TEST_DATA = {
        thing1: { value: '高尔夫会员杯比赛' },
        name3: { value: '张三' },
        thing2: { value: '北京昌平天理高尔夫球场' },
        date4: { value: '2026-02-22 19:45' },
        thing7: { value: '教练为您报名参赛成功' },
      };
      if (templateKeys.length > 0) {
        const dynamicData = {};
        for (const key of templateKeys) {
          dynamicData[key] = MINIMAL_TEST_DATA[key] || { value: '测试' };
        }
        requestPayload = {
          touser: registration.openid,
          template_id: templateId,
          data: dynamicData,
        };
        console.log(
          'minimal test dynamic payload:',
          JSON.stringify(requestPayload)
        );
      }
    }
    const sendRes = await uniCloud.httpclient.request(
      `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${accessToken}`,
      {
        method: 'POST',
        dataType: 'json',
        contentType: 'application/json',
        data: JSON.stringify(requestPayload),
      }
    );
    const body = sendRes.data || {};
    console.log('subscribe send response:', JSON.stringify(body));
    if (body.errcode === 0) {
      if (markSent) {
        await registrationsCollection.doc(registration._id).update({
          payment_notice_sent: true,
          payment_notice_time: Date.now(),
          update_time: Date.now(),
        });
      }
      return { sent: true };
    } else {
      console.error('订阅消息发送失败:', body);
      return {
        sent: false,
        errcode: body.errcode,
        message: body.errcode
          ? `${body.errmsg || '微信接口返回失败'} (${body.errcode})`
          : body.errmsg || '微信接口返回失败',
      };
    }
  } catch (error) {
    console.error('订阅消息发送异常:', error);
    return { sent: false, message: error.message || '发送异常' };
  }
}

async function markRegistrationPaid(registration, paymentOrderNo) {
  if (!registration || !registration._id) return registration;
  const now = Date.now();
  const updateData = { update_time: now };
  if (registration.payment_status !== 'paid') {
    updateData.payment_status = 'paid';
    updateData.payment_time = now;
  }
  if (paymentOrderNo && registration.payment_order_no !== paymentOrderNo) {
    updateData.payment_order_no = paymentOrderNo;
  }
  if (Object.keys(updateData).length > 1) {
    await registrationsCollection.doc(registration._id).update(updateData);
    registration = {
      ...registration,
      ...updateData,
    };
  }
  await trySendPaymentSubscribe(registration);
  return registration;
}

/**
 * 生成随机字符串
 */
function generateNonceStr(length = 32) {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * 生成订单号：时间戳 + 随机数
 */
function generateOrderNo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `${y}${m}${d}${h}${min}${s}${rand}`;
}

/**
 * MD5签名
 */
function md5Sign(params, apiKey) {
  const sortedKeys = Object.keys(params).sort();
  let stringA = '';
  for (const key of sortedKeys) {
    const val = params[key];
    if (val !== '' && val !== undefined && val !== null && key !== 'sign') {
      stringA += `${key}=${val}&`;
    }
  }
  stringA += `key=${apiKey}`;
  return crypto
    .createHash('md5')
    .update(stringA, 'utf8')
    .digest('hex')
    .toUpperCase();
}

/**
 * 对象转XML
 */
function toXml(obj) {
  let xml = '<xml>';
  for (const key in obj) {
    xml += `<${key}><![CDATA[${obj[key]}]]></${key}>`;
  }
  xml += '</xml>';
  return xml;
}

/**
 * 简易XML解析（提取标签值）
 */
function parseXml(xml) {
  const result = {};
  const regex = /<(\w+)><!\[CDATA\[(.*?)\]\]><\/\1>/g;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    result[match[1]] = match[2];
  }
  // 也处理不带CDATA的情况
  const regex2 = /<(\w+)>([^<]+)<\/\1>/g;
  while ((match = regex2.exec(xml)) !== null) {
    if (!result[match[1]]) {
      result[match[1]] = match[2];
    }
  }
  return result;
}

/**
 * 创建微信支付订单
 */
async function createOrder(event) {
  const { appid, mchId, apiKey, notifyUrl } = getWechatConfig();
  const { openid, registration_id } = event;
  if (!openid) {
    return { code: 401, message: '未登录' };
  }
  if (!registration_id) {
    return { code: 400, message: '缺少报名记录ID' };
  }

  // 查询报名记录
  const regRes = await registrationsCollection.doc(registration_id).get();
  if (regRes.data.length === 0) {
    return { code: 404, message: '报名记录不存在' };
  }
  const registration = regRes.data[0];

  // 验证是本人的报名记录
  if (registration.openid !== openid) {
    return { code: 403, message: '无权操作此报名记录' };
  }

  // 已缴费
  if (registration.payment_status === 'paid') {
    return { code: 409, message: '该报名已缴费，无需重复支付' };
  }
  if (registration.payment_status === 'admin_free') {
    return { code: 409, message: '该报名已免缴费' };
  }

  // 按项目名称查询各项目费用并累加
  const allEventNames = extractSelectedEventNames(registration);
  const eventsRes = await eventsCollection.get();
  const eventsMap = {};
  for (const e of eventsRes.data || []) {
    eventsMap[e.name] = normalizeFeeToFen(e.fee);
  }
  const requiredFee = normalizeFeeToFen(eventsMap[registration.required_event]);
  const fallbackFee = requiredFee > 0 ? requiredFee : 0;
  let totalFee = 0;
  for (const eName of allEventNames) {
    const eventFee = normalizeFeeToFen(eventsMap[eName]);
    totalFee += eventFee > 0 ? eventFee : fallbackFee;
  }

  if (totalFee <= 0) {
    // 免费，直接标记为已缴费
    await markRegistrationPaid(registration);
    return {
      code: 200,
      message: '该项目免费，已自动完成',
      data: { free: true },
    };
  }

  // 检查微信支付配置
  if (!mchId || !apiKey || !notifyUrl || !appid) {
    // 微信支付未配置，模拟支付模式
    return {
      code: 200,
      message: '微信支付未配置，使用模拟支付',
      data: {
        mock: true,
        registration_id,
        total_fee: totalFee,
        event_name: registration.event_name || '',
      },
    };
  }

  // 生成订单号
  const orderNo = generateOrderNo();
  const nonceStr = generateNonceStr();

  // 统一下单参数
  const unifiedOrderParams = {
    appid,
    mch_id: mchId,
    nonce_str: nonceStr,
    body: `赛事报名-${registration.event_name || '体育赛事'}`,
    out_trade_no: orderNo,
    total_fee: totalFee,
    spbill_create_ip: '127.0.0.1',
    notify_url: notifyUrl,
    trade_type: 'JSAPI',
    openid: openid,
  };

  // 签名
  unifiedOrderParams.sign = md5Sign(unifiedOrderParams, apiKey);

  // 调用微信统一下单API
  const xmlData = toXml(unifiedOrderParams);
  const wxRes = await uniCloud.httpclient.request(
    'https://api.mch.weixin.qq.com/pay/unifiedorder',
    {
      method: 'POST',
      content: xmlData,
      contentType: 'text/xml',
      dataType: 'text',
    }
  );

  const resData = parseXml(wxRes.data);

  if (resData.return_code !== 'SUCCESS' || resData.result_code !== 'SUCCESS') {
    console.error('统一下单失败:', resData);
    return {
      code: 500,
      message:
        '创建支付订单失败: ' +
        (resData.return_msg || resData.err_code_des || '未知错误'),
    };
  }

  // 保存订单号到报名记录
  await registrationsCollection.doc(registration_id).update({
    payment_order_no: orderNo,
    update_time: Date.now(),
  });

  // 生成前端调起支付的参数
  const timeStamp = String(Math.floor(Date.now() / 1000));
  const payParams = {
    appId: appid,
    timeStamp,
    nonceStr: resData.nonce_str || nonceStr,
    package: `prepay_id=${resData.prepay_id}`,
    signType: 'MD5',
  };
  payParams.paySign = md5Sign(payParams, apiKey);

  return {
    code: 200,
    message: '订单创建成功',
    data: {
      mock: false,
      orderNo,
      payParams: {
        timeStamp: payParams.timeStamp,
        nonceStr: payParams.nonceStr,
        package: payParams.package,
        signType: payParams.signType,
        paySign: payParams.paySign,
      },
    },
  };
}

/**
 * 微信支付回调通知
 */
async function notify(event) {
  const { apiKey } = getWechatConfig();
  const xmlBody = event.body || '';
  const data = parseXml(xmlBody);

  // 验签
  const sign = data.sign;
  delete data.sign;
  const calcSign = md5Sign(data, apiKey);
  if (sign !== calcSign) {
    console.error('支付回调验签失败');
    return '<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[签名验证失败]]></return_msg></xml>';
  }

  if (data.result_code === 'SUCCESS') {
    const orderNo = data.out_trade_no;
    // 更新报名记录的缴费状态
    const regRes = await registrationsCollection
      .where({ payment_order_no: orderNo })
      .get();
    if (regRes.data.length > 0) {
      await markRegistrationPaid(regRes.data[0], orderNo);
    }
  }

  return '<xml><return_code><![CDATA[SUCCESS]]></return_code><return_msg><![CDATA[OK]]></return_msg></xml>';
}

/**
 * 查询订单支付状态
 */
async function queryOrder(event) {
  const { appid, mchId, apiKey } = getWechatConfig();
  const { registration_id, openid } = event;
  if (!registration_id) {
    return { code: 400, message: '缺少报名记录ID' };
  }
  if (!openid) {
    return { code: 401, message: '未登录' };
  }

  const regRes = await registrationsCollection.doc(registration_id).get();
  if (regRes.data.length === 0) {
    return { code: 404, message: '报名记录不存在' };
  }

  const registration = regRes.data[0];

  // 验证是本人的订单
  if (registration.openid !== openid) {
    return { code: 403, message: '无权查询此订单' };
  }

  // 如果已标记为paid，直接返回
  if (
    registration.payment_status === 'paid' ||
    registration.payment_status === 'admin_free'
  ) {
    if (
      registration.payment_status === 'paid' &&
      !registration.payment_notice_sent
    ) {
      await trySendPaymentSubscribe(registration);
    }
    return {
      code: 200,
      data: {
        payment_status: registration.payment_status,
        payment_time: registration.payment_time,
        payment_order_no: registration.payment_order_no || '',
      },
    };
  }

  // 如果有订单号且微信支付已配置，主动查询微信
  if (registration.payment_order_no && mchId && apiKey && appid) {
    const nonceStr = generateNonceStr();
    const queryParams = {
      appid,
      mch_id: mchId,
      out_trade_no: registration.payment_order_no,
      nonce_str: nonceStr,
    };
    queryParams.sign = md5Sign(queryParams, apiKey);

    const xmlData = toXml(queryParams);
    const wxRes = await uniCloud.httpclient.request(
      'https://api.mch.weixin.qq.com/pay/orderquery',
      {
        method: 'POST',
        content: xmlData,
        contentType: 'text/xml',
        dataType: 'text',
      }
    );

    const resData = parseXml(wxRes.data);
    if (resData.trade_state === 'SUCCESS') {
      await markRegistrationPaid(registration, registration.payment_order_no);
      return {
        code: 200,
        data: {
          payment_status: 'paid',
          payment_time: Date.now(),
          payment_order_no: registration.payment_order_no || '',
        },
      };
    }
  }

  return {
    code: 200,
    data: {
      payment_status: registration.payment_status,
      payment_order_no: registration.payment_order_no || '',
    },
  };
}

/**
 * 模拟支付（仅微信支付未配置时使用，通过云函数安全写库）
 */
async function mockPay(event) {
  const { mchId, apiKey } = getWechatConfig();
  const { registration_id, openid } = event;
  if (!openid) {
    return { code: 401, message: '未登录' };
  }
  if (!registration_id) {
    return { code: 400, message: '缺少报名记录ID' };
  }
  // 仅在未配置微信支付时允许模拟支付
  if (mchId && apiKey) {
    return { code: 403, message: '正式支付环境不允许模拟支付' };
  }

  const regRes = await registrationsCollection.doc(registration_id).get();
  if (regRes.data.length === 0) {
    return { code: 404, message: '报名记录不存在' };
  }
  const registration = regRes.data[0];

  if (registration.openid !== openid) {
    return { code: 403, message: '无权操作此报名记录' };
  }
  if (
    registration.payment_status === 'paid' ||
    registration.payment_status === 'admin_free'
  ) {
    return { code: 409, message: '该报名已缴费' };
  }

  const now = Date.now();
  const mockOrderNo = registration.payment_order_no || generateOrderNo();
  await markRegistrationPaid(registration, mockOrderNo);

  return {
    code: 200,
    message: '模拟支付成功',
    data: {
      payment_status: 'paid',
      payment_time: now,
      payment_order_no: mockOrderNo,
    },
  };
}
