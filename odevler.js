/* =========================================
   SIDEL BLOG
   GITHUB ÖDEV YÖNETİM SİSTEMİ
========================================= */


/* GITHUB AYARLARI */

const GITHUB = {

    owner: "sidelyaulas",

    repo: "sidel-blog",

    branch: "main",

    folder: "odev-dosyalari"

};


const API = `https://api.github.com/repos/${GITHUB.owner}/${GITHUB.repo}`;

const MANIFEST = `${GITHUB.folder}/manifest.json`;

const API_VERSION = "2026-03-10";

const MAX_FILE_SIZE = 20 * 1024 * 1024;


/* OTURUM */

let githubToken = "";

let isAdmin = false;


/* HTML ELEMENTLERİ */

const passwordModal = document.getElementById("passwordModal");

const passwordForm = document.getElementById("passwordForm");

const passwordInput = document.getElementById("githubToken");

const passwordError = document.getElementById("passwordError");

const adminPanel = document.getElementById("adminPanel");

const assignmentForm = document.getElementById("assignmentForm");

const assignmentList = document.getElementById("assignmentList");

const uploadMessage = document.getElementById("uploadMessage");


/* =========================================
   GITHUB API BAŞLIKLARI
========================================= */

function getHeaders(token = "") {

    const result = {

        "Accept": "application/vnd.github+json",

        "X-GitHub-Api-Version": API_VERSION,

        "Content-Type": "application/json"

    };

    if (token) {

        result.Authorization = `Bearer ${token}`;

    }

    return result;

}


/* =========================================
   GITHUB İSTEK FONKSİYONU
========================================= */

async function githubRequest(url, options = {}, token = "") {

    const response = await fetch(url, {

        ...options,

        cache: "no-store",

        headers: {

            ...getHeaders(token),

            ...(options.headers || {})

        }

    });


    const responseText = await response.text();

    let data = {};

    try {

        data = responseText ? JSON.parse(responseText) : {};

    } catch {

        data = {};

    }


    if (!response.ok) {

        const error = new Error(

            data.message || `GitHub hatası: ${response.status}`

        );

        error.status = response.status;

        throw error;

    }

    return data;

}


/* =========================================
   DOSYA API URL'Sİ
========================================= */

function contentsUrl(path) {

    const safePath = path

        .split("/")

        .map(encodeURIComponent)

        .join("/");


    return `${API}/contents/${safePath}`;

}


/* =========================================
   BASE64 DÖNÜŞÜMÜ
========================================= */

function bytesToBase64(bytes) {

    let binary = "";

    const chunkSize = 32768;


    for (let i = 0; i < bytes.length; i += chunkSize) {

        const chunk = bytes.subarray(
            i,
            i + chunkSize
        );

        binary += String.fromCharCode(...chunk);

    }


    return btoa(binary);

}


function textToBase64(text) {

    return bytesToBase64(

        new TextEncoder().encode(text)

    );

}


function base64ToText(content) {

    const binary = atob(

        content.replace(/\s/g, "")

    );


    const bytes = Uint8Array.from(

        binary,

        character => character.charCodeAt(0)

    );


    return new TextDecoder().decode(bytes);

}


/* =========================================
   MANIFEST DOSYASINI GETİR
========================================= */

async function getManifest(token = "") {

    try {

        const data = await githubRequest(

            `${contentsUrl(MANIFEST)}?ref=${encodeURIComponent(GITHUB.branch)}`,

            {},

            token

        );


        return {

            items: JSON.parse(

                base64ToText(data.content)

            ),

            sha: data.sha

        };

    } catch (error) {

        if (error.status === 404) {

            return {

                items: [],

                sha: null

            };

        }

        throw error;

    }

}


/* =========================================
   MANIFEST DOSYASINI GÜNCELLE
========================================= */

async function updateManifest(items) {

    const current = await getManifest(githubToken);


    const payload = {

        message: "SIDEL: Ödev arşivi güncellendi",

        content: textToBase64(

            JSON.stringify(items, null, 2)

        ),

        branch: GITHUB.branch

    };


    if (current.sha) {

        payload.sha = current.sha;

    }


    await githubRequest(

        contentsUrl(MANIFEST),

        {

            method: "PUT",

            body: JSON.stringify(payload)

        },

        githubToken

    );

}


/* =========================================
   KLAVYE KISAYOLU
========================================= */

// CTRL + ALT + O

document.addEventListener("keydown", function(event) {

    if (

        event.ctrlKey &&

        event.altKey &&

        event.code === "KeyO"

    ) {

        event.preventDefault();


        if (!isAdmin) {

            passwordModal.hidden = false;

            passwordInput.focus();

        } else {

            adminPanel.hidden = !adminPanel.hidden;


            if (!adminPanel.hidden) {

                adminPanel.scrollIntoView({

                    behavior: "smooth"

                });

            }

        }

    }


    // ESC ile giriş ekranını kapat.

    if (event.key === "Escape") {

        passwordModal.hidden = true;

    }

});


/* =========================================
   GITHUB TOKEN İLE GİRİŞ
========================================= */

passwordForm.addEventListener("submit", async function(event) {

    event.preventDefault();


    const token = passwordInput.value.trim();


    passwordError.textContent =
        "GitHub bağlantısı kontrol ediliyor...";


    try {

        if (

            GITHUB.owner === "GITHUB_KULLANICI_ADIN" ||

            GITHUB.repo === "GITHUB_REPO_ADI"

        ) {

            throw new Error(
                "Önce GitHub kullanıcı adı ve repo bilgilerini düzenlemelisin."
            );

        }


        // Token doğrulaması.

        // Repo bilgisine erişebiliyorsa giriş kabul edilir.

        await githubRequest(

            API,

            {},

            token

        );


        // Token yalnızca sayfa açıkken bellekte tutulur.

        // localStorage veya sessionStorage kullanılmaz.

        githubToken = token;

        isAdmin = true;


        passwordInput.value = "";

        passwordError.textContent = "";

        passwordModal.hidden = true;

        adminPanel.hidden = false;


        await renderAssignments();


        adminPanel.scrollIntoView({

            behavior: "smooth"

        });


    } catch (error) {

        passwordError.textContent =
            "Giriş başarısız: " + error.message;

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

document.getElementById("logoutButton").addEventListener("click", () => {

    githubToken = "";

    isAdmin = false;

    adminPanel.hidden = true;

    renderAssignments();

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
   DOSYAYI BASE64 OLARAK HAZIRLA
========================================= */

async function fileToBase64(file) {

    const buffer = await file.arrayBuffer();

    const bytes = new Uint8Array(buffer);

    return bytesToBase64(bytes);

}


/* =========================================
   GITHUB'A DOSYA YÜKLE
========================================= */

async function uploadToGitHub(file) {

    const base64 = await fileToBase64(file);


    const fileName =

        Date.now() + "-" + safeFileName(file.name);


    const path = `${GITHUB.folder}/${fileName}`;


    const payload = {

        message: `SIDEL: ${file.name} yüklendi`,

        content: base64,

        branch: GITHUB.branch

    };


    await githubRequest(

        contentsUrl(path),

        {

            method: "PUT",

            body: JSON.stringify(payload)

        },

        githubToken

    );


    return {

        path: path,

        fileName: file.name

    };

}


/* =========================================
   YENİ ÖDEV EKLE
========================================= */

assignmentForm.addEventListener("submit", async function(event) {

    event.preventDefault();


    if (!isAdmin || !githubToken) {

        alert("Önce yönetici girişi yapmalısın.");

        return;

    }


    const title = document

        .getElementById("assignmentTitle")

        .value.trim();


    const course = document

        .getElementById("assignmentCourse")

        .value.trim();


    const description = document

        .getElementById("assignmentDescription")

        .value.trim();


    const fileInput = document.getElementById("assignmentFile");

    const file = fileInput.files[0];


    if (!file) {

        uploadMessage.textContent = "Lütfen dosya seç.";

        return;

    }


    const allowedExtensions =

        /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt|png|jpg|jpeg)$/i;


    if (!allowedExtensions.test(file.name)) {

        uploadMessage.textContent =
            "Bu dosya türü desteklenmiyor.";

        return;

    }


    if (file.size > MAX_FILE_SIZE) {

        uploadMessage.textContent =
            "Dosya boyutu 20 MB sınırını geçemez.";

        return;

    }


    if (!title || !course) {

        uploadMessage.textContent =
            "Başlık ve ders adı zorunludur.";

        return;

    }


    const submitButton = assignmentForm.querySelector(

        'button[type="submit"]'

    );


    submitButton.disabled = true;


    uploadMessage.textContent =
        "Dosya GitHub'a yükleniyor...";


    let uploadedFile = null;


    try {

        // 1. Dosyayı GitHub'a yükle.

        uploadedFile = await uploadToGitHub(file);


        // 2. Mevcut ödevleri getir.

        const current = await getManifest(githubToken);


        // 3. Yeni ödev bilgisini oluştur.

        const newAssignment = {

            id: crypto.randomUUID(),

            title: title,

            course: course,

            description: description,

            fileName: uploadedFile.fileName,

            path: uploadedFile.path,

            size: file.size,

            createdAt: new Date().toISOString()

        };


        // 4. Manifest dosyasını güncelle.

        await updateManifest([

            ...current.items,

            newAssignment

        ]);


        uploadMessage.textContent =
            "Ödev başarıyla GitHub reposuna kaydedildi!";


        assignmentForm.reset();


        // 5. Ekrandaki listeyi yenile.

        await renderAssignments();


    } catch (error) {

        console.error(error);


        if (uploadedFile) {

            uploadMessage.textContent =
                "Dosya yüklendi ancak ödev listesi güncellenemedi: " +
                error.message;

        } else {

            uploadMessage.textContent =
                "Yükleme başarısız: " + error.message;

        }

    } finally {

        submitButton.disabled = false;

    }

});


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
   GITHUB'DAN ÖDEVLERİ GÖSTER
========================================= */

async function renderAssignments() {

    assignmentList.replaceChildren();


    try {

        const data = await getManifest();


        const assignments = data.items.sort((a, b) => {

            return new Date(b.createdAt) - new Date(a.createdAt);

        });


        if (assignments.length === 0) {

            showEmptyState();

            return;

        }


        assignments.forEach(assignment => {

            const card = document.createElement("article");

            card.className = "assignment-card";


            const category = document.createElement("span");

            category.className = "assignment-category";

            category.textContent = assignment.course;


            const title = document.createElement("h3");

            title.textContent = assignment.title;


            const description = document.createElement("p");

            description.textContent =

                assignment.description ||

                "Bu ödev için açıklama eklenmemiş.";


            const date = document.createElement("span");

            date.className = "assignment-date";


            const formattedDate = new Intl.DateTimeFormat("tr-TR", {

                dateStyle: "medium"

            }).format(new Date(assignment.createdAt));


            date.textContent =

                formattedDate + " • " +

                formatFileSize(assignment.size);


            const download = document.createElement("a");


            const rawPath = assignment.path

                .split("/")

                .map(encodeURIComponent)

                .join("/");


            download.href =

                `https://raw.githubusercontent.com/${GITHUB.owner}/${GITHUB.repo}/${encodeURIComponent(GITHUB.branch)}/${rawPath}`;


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


            // Yalnızca yönetici oturumunda silme butonu göster.

            if (isAdmin) {

                const deleteButton = document.createElement("button");

                deleteButton.className = "delete-button";

                deleteButton.textContent = "Sil";


                deleteButton.addEventListener("click", () => {

                    deleteAssignment(assignment);

                });


                card.appendChild(deleteButton);

            }


            assignmentList.appendChild(card);

        });


    } catch (error) {

        console.error(error);


        const message = document.createElement("p");

        message.className = "empty-state";

        message.textContent =
            "Ödevler yüklenemedi: " + error.message;


        assignmentList.appendChild(message);

    }

}


/* =========================================
   ÖDEV SİL
========================================= */

async function deleteAssignment(assignment) {

    if (!isAdmin || !githubToken) return;


    const confirmed = confirm(

        `"${assignment.title}" adlı ödevi silmek istediğine emin misin?`

    );


    if (!confirmed) return;


    try {

        // Önce dosyanın GitHub SHA bilgisini al.

        const fileData = await githubRequest(

            `${contentsUrl(assignment.path)}?ref=${encodeURIComponent(GITHUB.branch)}`,

            {},

            githubToken

        );


        // Önce manifest listesinden kaldır.

        const current = await getManifest(githubToken);


        const updated = current.items.filter(item => {

            return item.path !== assignment.path;

        });


        await updateManifest(updated);


        // Ardından fiziksel dosyayı GitHub reposundan sil.

        await githubRequest(

            contentsUrl(assignment.path),

            {

                method: "DELETE",

                body: JSON.stringify({

                    message: `SIDEL: ${assignment.fileName} silindi`,

                    sha: fileData.sha,

                    branch: GITHUB.branch

                })

            },

            githubToken

        );


        await renderAssignments();


        alert("Ödev başarıyla silindi.");

    } catch (error) {

        console.error(error);

        alert(
            "Silme işlemi sırasında hata oluştu: " +
            error.message
        );

    }

}


/* =========================================
   BOŞ ARŞİV
========================================= */

function showEmptyState() {

    const empty = document.createElement("div");

    empty.className = "empty-state";


    const icon = document.createElement("div");

    icon.className = "empty-icon";

    icon.textContent = "♧";


    const title = document.createElement("h3");

    title.textContent = "Henüz ödev eklenmemiş.";


    const description = document.createElement("p");

    description.textContent =
        "Yeni çalışmalar eklendikçe burada görünecek.";


    empty.append(

        icon,

        title,

        description

    );


    assignmentList.appendChild(empty);

}


/* =========================================
   SAYFA AÇILDIĞINDA
========================================= */

renderAssignments();