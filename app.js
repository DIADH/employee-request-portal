function show_toast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(show_toast.timeout_id);
  show_toast.timeout_id = window.setTimeout(() => toast.classList.remove("show"), 3200);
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
  if (!request_title.value.trim()) {
    set_error(request_title, "#title-error", "请填写事务标题");
    is_valid = false;
  }
  if (!request_detail.value.trim()) {
    set_error(request_detail, "#detail-error", "请填写详细说明");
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

function save_draft(form, show_message = true) {
  const data = Object.fromEntries(new FormData(form).entries());
  delete data.attachment;
  delete data._honey;
  localStorage.setItem("employee_request_draft", JSON.stringify(data));
  if (show_message) show_toast("草稿已保存到当前浏览器");
}

function restore_draft(form) {
  const saved_draft = localStorage.getItem("employee_request_draft");
  if (!saved_draft) return;
  const data = JSON.parse(saved_draft);
  Object.entries(data).forEach(([name, value]) => {
    if (name.startsWith("_")) return;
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

function show_submission_result() {
  const parameters = new URLSearchParams(window.location.search);
  if (parameters.get("submitted") !== "1") return;
  localStorage.removeItem("employee_request_draft");
  show_toast("事务已成功发送");
  window.history.replaceState({}, "", window.location.pathname);
}

function submit_form(event) {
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
  save_draft(form, false);
  document.querySelector("#request-id").value = request.request_id;
  document.querySelector("#submitted-at").value = new Date(request.created_at).toLocaleString("zh-CN");

  const submit_button = document.querySelector("#submit-button");
  submit_button.disabled = true;
  submit_button.textContent = "正在发送…";
  HTMLFormElement.prototype.submit.call(form);
}

function initialize_page() {
  const form = document.querySelector("#request-form");
  const attachment = document.querySelector("#attachment");
  const due_date = document.querySelector("#due-date");

  due_date.min = new Date().toISOString().split("T")[0];
  document.querySelector("#next-url").value = `${window.location.origin}${window.location.pathname}?submitted=1`;
  restore_draft(form);
  show_submission_result();
  attachment.addEventListener("change", () => {
    document.querySelector("#upload-title").textContent = attachment.files[0]?.name || "点击上传文件";
  });
  document.querySelector("#save-button").addEventListener("click", () => save_draft(form));
  form.addEventListener("submit", submit_form);
}

initialize_page();
