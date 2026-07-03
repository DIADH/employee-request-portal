function update_count(input, counter) {
  counter.textContent = `${input.value.length} / ${input.maxLength}`;
}

function show_toast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(show_toast.timeout_id);
  show_toast.timeout_id = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function clear_errors() {
  document.querySelectorAll(".field-error").forEach((element) => {
    element.textContent = "";
  });
  document.querySelectorAll(".invalid").forEach((element) => {
    element.classList.remove("invalid");
  });
}

function set_error(input, error_id, message) {
  if (input) input.classList.add("invalid");
  document.querySelector(error_id).textContent = message;
}

function validate_form(form) {
  clear_errors();
  let is_valid = true;
  const request_type = form.querySelector('input[name="request_type"]:checked');
  const request_title = form.querySelector("#request-title");
  const request_detail = form.querySelector("#request-detail");
  const consent = form.querySelector("#consent");
  const attachment = form.querySelector("#attachment");

  if (!request_type) {
    set_error(null, "#type-error", "请选择事务类型");
    is_valid = false;
  }
  if (request_title.value.trim().length < 4) {
    set_error(request_title, "#title-error", "标题至少填写 4 个字");
    is_valid = false;
  }
  if (request_detail.value.trim().length < 10) {
    set_error(request_detail, "#detail-error", "详细说明至少填写 10 个字");
    is_valid = false;
  }
  if (attachment.files[0]?.size > 10 * 1024 * 1024) {
    set_error(null, "#file-error", "文件不能超过 10MB");
    is_valid = false;
  }
  if (!consent.checked) {
    set_error(null, "#consent-error", "提交前请确认信息使用说明");
    is_valid = false;
  }
  return is_valid;
}

function collect_form_data(form) {
  const data = new FormData(form);
  return {
    request_id: `REQ-${Date.now().toString().slice(-8)}`,
    request_type: data.get("request_type"),
    request_title: data.get("request_title").trim(),
    request_detail: data.get("request_detail").trim(),
    priority: data.get("priority"),
    due_date: data.get("due_date"),
    attachment_name: data.get("attachment")?.name || "",
    created_at: new Date().toISOString()
  };
}

function save_draft(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  delete data.attachment;
  localStorage.setItem("employee_request_draft", JSON.stringify(data));
  show_toast("草稿已保存到当前浏览器");
}

function restore_draft(form) {
  const saved_draft = localStorage.getItem("employee_request_draft");
  if (!saved_draft) return;
  const data = JSON.parse(saved_draft);
  Object.entries(data).forEach(([name, value]) => {
    const input = form.elements[name];
    if (!input) return;
    if (input instanceof RadioNodeList) {
      input.value = value;
    } else if (input.type === "checkbox") {
      input.checked = value === "on";
    } else {
      input.value = value;
    }
  });
}

async function send_email(request, form) {
  const payload = new FormData();
  const attachment = form.querySelector("#attachment").files[0];
  payload.append("事务编号", request.request_id);
  payload.append("事务类型", request.request_type);
  payload.append("事务标题", request.request_title);
  payload.append("详细说明", request.request_detail);
  payload.append("优先级", request.priority);
  payload.append("期望完成日期", request.due_date || "未填写");
  payload.append("提交时间", new Date(request.created_at).toLocaleString("zh-CN"));
  payload.append("_subject", `员工事务提交：${request.request_title}`);
  payload.append("_template", "table");
  payload.append("_captcha", "false");
  if (attachment) payload.append("attachment", attachment, attachment.name);

  const response = await fetch("https://formsubmit.co/ajax/qy148973904@163.com", {
    method: "POST",
    headers: { Accept: "application/json" },
    body: payload
  });
  if (!response.ok) throw new Error(`邮件服务返回 ${response.status}`);
  const result = await response.json();
  if (result.success === false || result.success === "false") {
    throw new Error(result.message || "邮件服务拒绝了本次提交");
  }
}

async function submit_form(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!validate_form(form)) {
    form.querySelector(".field-error:not(:empty)")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const request = collect_form_data(form);
  const requests = JSON.parse(localStorage.getItem("employee_requests") || "[]");
  requests.unshift(request);
  localStorage.setItem("employee_requests", JSON.stringify(requests));
  const submit_button = document.querySelector("#submit-button");
  submit_button.disabled = true;
  submit_button.textContent = "正在发送…";

  try {
    await send_email(request, form);
    localStorage.removeItem("employee_request_draft");
    form.reset();
    update_count(document.querySelector("#request-title"), document.querySelector("#title-count"));
    update_count(document.querySelector("#request-detail"), document.querySelector("#detail-count"));
    document.querySelector("#upload-title").textContent = "点击上传文件";
    show_toast(`已发送，事务编号：${request.request_id}。首次使用请查收激活邮件`);
  } catch (error) {
    save_draft(form);
    show_toast(`发送失败，内容已保存为草稿：${error.message}`);
  } finally {
    submit_button.disabled = false;
    submit_button.innerHTML = "提交事务 <span>→</span>";
  }
}

function initialize_page() {
  const form = document.querySelector("#request-form");
  const title_input = document.querySelector("#request-title");
  const detail_input = document.querySelector("#request-detail");
  const attachment = document.querySelector("#attachment");
  const due_date = document.querySelector("#due-date");

  due_date.min = new Date().toISOString().split("T")[0];
  restore_draft(form);
  update_count(title_input, document.querySelector("#title-count"));
  update_count(detail_input, document.querySelector("#detail-count"));

  title_input.addEventListener("input", () => update_count(title_input, document.querySelector("#title-count")));
  detail_input.addEventListener("input", () => update_count(detail_input, document.querySelector("#detail-count")));
  attachment.addEventListener("change", () => {
    document.querySelector("#upload-title").textContent = attachment.files[0]?.name || "点击上传文件";
  });
  document.querySelector("#save-button").addEventListener("click", () => save_draft(form));
  form.addEventListener("submit", submit_form);
}

initialize_page();
