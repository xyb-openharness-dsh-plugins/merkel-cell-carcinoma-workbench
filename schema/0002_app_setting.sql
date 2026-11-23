/* 0002_app_setting.sql — 应用级键值设置（本机偏好、数据目录指针等；不存任何病情事实） */
CREATE TABLE app_setting (
  key           TEXT PRIMARY KEY,
  value         TEXT,
  updated_at    TEXT
);
