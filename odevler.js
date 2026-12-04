/* =========================================
   SIDEL BLOG
   SUPABASE ÖDEV YÖNETİM SİSTEMİ
========================================= */


/* SUPABASE AYARLARI */

const SUPABASE_URL = "https://whvsjabjebbxjjtdfxcj.supabase.co";

const SUPABASE_KEY = "sb_publishable_YnjFlZ33yuh5I1IJwesHiQ_gw7cno9t";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


/* GENEL AYARLAR */

const MAX_FILE_SIZE = 20 * 1024 * 1024;

const STORAGE_BUCKET = "assignments";

let isAdmin = false;

let currentUser = null;

let allAssignments = [];


/* HTML ELEMENTLERİ */

const passwordModal = document.getElementById("passwordModal");

const passwordForm = document.getElementById("passwordForm");

const passwordError = document.getElementById("passwordError");

const adminEmail = document.getElementById("adminEmail");

const adminPassword = document.getElementById("adminPassword");

const loginButton = document.getElementById("loginButton");

const adminPanel = document.getElementById("adminPanel");

const assignmentForm = document.getElementById("assignmentForm");

const assignmentList = document.getElementById("assignmentList");

const uploadMessage = document.getElementById("uploadMessage");

const logoutButton = document.getElementById("logoutButton");


/* =========================================
   YÖNETİCİ KONTROLÜ
========================================= */

async function checkAdmin() {

    const { data, error } = await supabaseClient.rpc("is_admin");

    if (error) {
        throw error;
    }

    return data === true;

}


/* =========================================
   OTURUM KONTROLÜ
========================================= */

async function initializeAuth() {

    try {

        const { data, error } = await supabaseClient.auth.getSession();

        if (error) throw error;

        const session = data.session;

        if (!session) return;

        const admin = await checkAdmin();

        if (admin) {

            currentUser = session.user;

            isAdmin = true;

            adminPanel.hidden = false;

        } else {

            await supabaseClient.auth.signOut();

        }

    } catch (error) {

        console.error("Oturum kontrolü:", error);

    }

}


/* =========================================
   KLAVYE KISAYOLU
   CTRL + ALT + O
========================================= */

document.addEventListener("keydown", function(event) {

    if (
        event.ctrlKey &&
        event.altKey &&
        event.code === "KeyO"
    ) {

        event.preventDefault();

        if (!isAdmin) {

            passwordModal.hidden = false;

            adminEmail.focus();

        } else {

            adminPanel.hidden = !adminPanel.hidden;

            if (!adminPanel.hidden) {

                adminPanel.scrollIntoView({
                    behavior: "smooth"
                });

            }

        }

    }


    if (event.key === "Escape") {

        passwordModal.hidden = true;

    }

});


/* =========================================
   E-POSTA VE ŞİFREYLE GİRİŞ
========================================= */

passwordForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = adminEmail.value.trim();

    const password = adminPassword.value;

    loginButton.disabled = true;

    passwordError.textContent = "Giriş kontrol ediliyor...";

    try {

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        const admin = await checkAdmin();

        if (!admin) {

            await supabaseClient.auth.signOut();

            throw new Error("Bu hesap yönetici yetkisine sahip değil.");

        }

        currentUser = data.user;

        isAdmin = true;

        passwordForm.reset();

        passwordError.textContent = "";

        passwordModal.hidden = true;

        adminPanel.hidden = false;

        await renderAssignments();

        adminPanel.scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {

        passwordError.textContent = error.message;

    } finally {

        loginButton.disabled = false;

    }

});


/* =========================================
   GİRİŞ PENCERESİNİ KAPAT
========================================= */

document.getElementById("closeModal").addEventListener("click", () => {

    passwordModal.hidden = true;

});


passwordModal.addEventListener("click", event => {

    if (event.target === passwordModal) {

        passwordModal.hidden = true;

    }

});


/* =========================================
   OTURUMU KAPAT
========================================= */

logoutButton.addEventListener("click", async () => {

    await supabaseClient.auth.signOut();

    isAdmin = false;

    currentUser = null;

    adminPanel.hidden = true;

    uploadMessage.textContent = "";

    await renderAssignments();

});


/* =========================================
   OTURUM DEĞİŞİKLİKLERİ
========================================= */

supabaseClient.auth.onAuthStateChange((event, session) => {

    if (event === "SIGNED_OUT") {

        isAdmin = false;

        currentUser = null;

        adminPanel.hidden = true;

    }

});


/* =========================================
   DOSYA ADINI DÜZENLE
========================================= */

function safeFileName(name) {

    return name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "-")
        .replace(/-+/g, "-");

}


/* =========================================
   DOSYA BOYUTUNU GÖSTER
========================================= */

function formatFileSize(bytes) {

    if (bytes < 1024 * 1024) {

        return (bytes / 1024).toFixed(1) + " KB";

    }

    return (bytes / (1024 * 1024)).toFixed(2) + " MB";

}


/* =========================================
   DOSYAYI SUPABASE'E YÜKLE
========================================= */

async function uploadFile(file) {

    const fileName = Date.now() + "-" + safeFileName(file.name);

    const filePath = fileName;

    const { data, error } = await supabaseClient
        .storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false
        });

    if (error) throw error;

    return data.path;

}


/* =========================================
   YENİ ÖDEV EKLE
========================================= */

assignmentForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!isAdmin) {

        alert("Önce yönetici girişi yapmalısın.");

        return;

    }

    const title = document.getElementById("assignmentTitle").value.trim();

    const course = document.getElementById("assignmentCourse").value.trim();

    const description = document.getElementById("assignmentDescription").value.trim();

    const fileInput = document.getElementById("assignmentFile");

    const file = fileInput.files[0];

    if (!file) {

        uploadMessage.textContent = "Lütfen dosya seç.";

        return;

    }

    const allowedExtensions = /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt|png|jpg|jpeg)$/i;

    if (!allowedExtensions.test(file.name)) {

        uploadMessage.textContent = "Bu dosya türü desteklenmiyor.";

        return;

    }

    if (file.size > MAX_FILE_SIZE) {

        uploadMessage.textContent = "Dosya boyutu 20 MB sınırını geçemez.";

        return;

    }

    if (!title || !course) {

        uploadMessage.textContent = "Başlık ve ders adı zorunludur.";

        return;

    }

    const submitButton = assignmentForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;

    uploadMessage.textContent = "Dosya Supabase'e yükleniyor...";

    let uploadedPath = null;

    try {

        uploadedPath = await uploadFile(file);

        const { error } = await supabaseClient
            .from("assignments")
            .insert({

                title: title,

                course: course,

                description: description,

                file_name: file.name,

                file_path: uploadedPath,

                file_size: file.size

            });

        if (error) throw error;

        uploadMessage.textContent = "Ödev başarıyla kaydedildi!";

        assignmentForm.reset();

        await renderAssignments();

    } catch (error) {

        console.error(error);

        if (uploadedPath) {

            await supabaseClient
                .storage
                .from(STORAGE_BUCKET)
                .remove([uploadedPath]);

        }

        uploadMessage.textContent = "Yükleme başarısız: " + error.message;

    } finally {

        submitButton.disabled = false;

    }

});


/* =========================================
   ÖDEVLERİ VERİTABANINDAN GETİR
========================================= */

async function renderAssignments() {

    assignmentList.replaceChildren();

    try {

        const { data, error } = await supabaseClient
            .from("assignments")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        allAssignments = data || [];

        updateArchiveStats();

        updateCourseFilter();

        renderFilteredAssignments();

    } catch (error) {

        console.error(error);

        const message = document.createElement("p");

        message.className = "empty-state";

        message.textContent = "Ödevler yüklenemedi: " + error.message;

        assignmentList.appendChild(message);

    }

}


/* =========================================
   İSTATİSTİKLER
========================================= */

function updateArchiveStats() {

    const total = allAssignments.length;

    const totalSize = allAssignments.reduce(
        (sum, item) => sum + (Number(item.file_size) || 0),
        0
    );

    const courses = new Set(
        allAssignments.map(item =>
            (item.course || "").trim().toLocaleLowerCase("tr-TR")
        )
    );

    document.getElementById("statTotal").textContent = total;

    document.getElementById("statSize").textContent =
        formatFileSize(totalSize);

    document.getElementById("statCourses").textContent =
        courses.size;

}


/* =========================================
   DERS FİLTRESİ
========================================= */

function updateCourseFilter() {

    const filter = document.getElementById("courseFilter");

    const selected = filter.value;

    const courses = [
        ...new Set(
            allAssignments
                .map(item => item.course)
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b, "tr"));

    filter.replaceChildren();

    const allOption = document.createElement("option");

    allOption.value = "";

    allOption.textContent = "Bütün dersler";

    filter.appendChild(allOption);

    courses.forEach(course => {

        const option = document.createElement("option");

        option.value = course;

        option.textContent = course;

        filter.appendChild(option);

    });

    filter.value = courses.includes(selected) ? selected : "";

}


/* =========================================
   ARAMA VE FİLTRELEME
========================================= */

function renderFilteredAssignments() {

    const searchTerm = document
        .getElementById("assignmentSearch")
        .value
        .trim()
        .toLocaleLowerCase("tr-TR");

    const selectedCourse =
        document.getElementById("courseFilter").value;

    const filtered = allAssignments.filter(item => {

        const searchable = [
            item.title || "",
            item.course || "",
            item.description || ""
        ]
        .join(" ")
        .toLocaleLowerCase("tr-TR");

        return searchable.includes(searchTerm) &&
            (!selectedCourse || item.course === selectedCourse);

    });

    assignmentList.replaceChildren();

    if (filtered.length === 0) {

        const empty = document.createElement("div");

        empty.className = "empty-state";

        const title = document.createElement("h3");

        title.textContent = allAssignments.length
            ? "Aramana uygun ödev bulunamadı."
            : "Henüz ödev eklenmemiş.";

        const description = document.createElement("p");

        description.textContent = allAssignments.length
            ? "Arama kelimesini veya ders filtresini değiştirebilirsin."
            : "Yeni çalışmalar eklendikçe burada görünecek.";

        empty.append(title, description);

        assignmentList.appendChild(empty);

        return;

    }


    filtered.forEach(assignment => {

        const card = document.createElement("article");

        card.className = "assignment-card";


        // DERS

        const category = document.createElement("span");

        category.className = "assignment-category";

        category.textContent = assignment.course;


        // BAŞLIK

        const title = document.createElement("h3");

        title.textContent = assignment.title;


        // AÇIKLAMA

        const description = document.createElement("p");

        description.textContent =
            assignment.description || "Bu ödev için açıklama eklenmemiş.";


        // TARİH

        const date = document.createElement("span");

        date.className = "assignment-date";

        const formattedDate = new Intl.DateTimeFormat("tr-TR", {
            dateStyle: "medium"
        }).format(new Date(assignment.created_at));

        date.textContent =
            formattedDate + " • " + formatFileSize(assignment.file_size);


        // İNDİRME

        const download = document.createElement("a");

        const { data: fileData } = supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(assignment.file_path);

        download.href = fileData.publicUrl;

        download.className = "download-link";

        download.textContent = "↓ Dosyayı indir";

        download.target = "_blank";

        download.rel = "noopener noreferrer";


        card.append(
            category,
            title,
            description,
            date,
            download
        );


        // YÖNETİCİ BUTONLARI

        if (isAdmin) {

            const editButton = document.createElement("button");

            editButton.type = "button";

            editButton.className = "edit-button";

            editButton.textContent = "Düzenle";

            editButton.addEventListener("click", () => {
                editAssignment(assignment);
            });


            const deleteButton = document.createElement("button");

            deleteButton.type = "button";

            deleteButton.className = "delete-button";

            deleteButton.textContent = "Sil";

            deleteButton.addEventListener("click", () => {
                deleteAssignment(assignment);
            });


            card.append(editButton, deleteButton);

        }


        assignmentList.appendChild(card);

    });

}


/* =========================================
   ÖDEV DÜZENLE
========================================= */

async function editAssignment(assignment) {

    if (!isAdmin) return;

    const title = prompt(
        "Ödev başlığı:",
        assignment.title
    );

    if (title === null) return;


    const course = prompt(
        "Ders adı:",
        assignment.course
    );

    if (course === null) return;


    const description = prompt(
        "Açıklama:",
        assignment.description || ""
    );

    if (description === null) return;


    if (!title.trim() || !course.trim()) {

        alert("Başlık ve ders adı boş bırakılamaz.");

        return;

    }


    try {

        const { error } = await supabaseClient
            .from("assignments")
            .update({

                title: title.trim(),

                course: course.trim(),

                description: description.trim()

            })
            .eq("id", assignment.id);

        if (error) throw error;

        await renderAssignments();

        alert("Ödev bilgileri güncellendi.");

    } catch (error) {

        console.error(error);

        alert("Düzenleme başarısız: " + error.message);

    }

}


/* =========================================
   ARAMA VE FİLTRE OLAYLARI
========================================= */

document
    .getElementById("assignmentSearch")
    .addEventListener("input", renderFilteredAssignments);


document
    .getElementById("courseFilter")
    .addEventListener("change", renderFilteredAssignments);


/* =========================================
   ÖDEV SİL
========================================= */

async function deleteAssignment(assignment) {

    if (!isAdmin) return;

    const confirmed = confirm(
        `"${assignment.title}" adlı ödevi silmek istediğine emin misin?`
    );

    if (!confirmed) return;

    try {

        const { error } = await supabaseClient
            .from("assignments")
            .delete()
            .eq("id", assignment.id);

        if (error) throw error;


        const { error: storageError } = await supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .remove([assignment.file_path]);

        if (storageError) {

            console.error("Dosya silinemedi:", storageError);

            alert("Ödev kaydı silindi ancak dosya depolama alanında kaldı.");

        } else {

            alert("Ödev başarıyla silindi.");

        }

        await renderAssignments();

    } catch (error) {

        console.error(error);

        alert("Silme işlemi başarısız: " + error.message);

    }

}


/* =========================================
   SAYFA AÇILDIĞINDA
========================================= */

async function startApplication() {

    await initializeAuth();

    await renderAssignments();

}


startApplication();