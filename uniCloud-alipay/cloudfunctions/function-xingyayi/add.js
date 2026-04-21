const db = uniCloud.database();
const collection = db.collection('xingyayi');

// 批量导入（数组版 option）
async function addTopics(data) {
  if (!Array.isArray(data) || data.length === 0) {
    return {
      code: 400,
      message: '参数必须是非空数组'
    };
  }

  const now = new Date();

  const docs = data.map((item, index) => {
    if (!item.id || !item.title || !item.option) {
      throw new Error(`第 ${index + 1} 条数据缺少必要字段`);
    }

    if (!Array.isArray(item.option) || item.option.length < 2) {
      throw new Error(`第 ${index + 1} 条题目 option 必须是数组，且至少包含两个选项`);
    }

    // 遍历 option 数组检查 value 类型
    item.option.forEach((opt, optIndex) => {
      if (typeof opt.value !== 'number') {
        throw new Error(`第 ${index + 1} 条题目的第 ${optIndex + 1} 个选项 value 必须是数字`);
      }
      if (!opt.title || !opt.key) {
        throw new Error(`第 ${index + 1} 条题目的第 ${optIndex + 1} 个选项缺少 title 或 key`);
      }
    });

    return {
      id: item.id,
      title: item.title,
      option: item.option,
      created_at: now,
      updated_at: now,
    };
  });

  const res = await collection.add(docs);

  return {
    code: 0,
    message: `成功批量上传 ${docs.length} 道题目`,
    data: res.ids || [],
  };
}

module.exports = {
  addTopics,
};
