import PocketBase from "https://cdn.jsdelivr.net/gh/pocketbase/js-sdk@master/dist/pocketbase.es.mjs"
import Swiper from "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.mjs"

let date = new Date();

/* ===== DATABASE HANDLING ===== */

const pbURL = "https://sbdb.psqsoft.org";

const pb = new PocketBase(pbURL);

pb.authStore.loadFromCookie(document.cookie);

let avatarURL;

let fileToken;

try {
    avatarURL = pbURL +
                "/api/files/users/" +
                pb.authStore.baseModel.id +
                "/" +
                pb.authStore.baseModel.avatar;
    
    fileToken = await pb.files.getToken();
} catch {
    window.location.href = "/login";
}

try {
    if (pb.authStore.baseModel.supporter == false) {
        window.location.href = "/donate";
    }
} catch {
    window.location.href = "/logout";
}

// Look for redirect cookie
let startIndex = document.cookie.indexOf("redirect=");
if (startIndex >= 0) {
    let cookie = "";
    let i = 0;
    while (true) {
        let char = document.cookie[startIndex + 9 + i];

        if (char != ';' && char != ' ' && char != undefined) {
            cookie += char;
        } else {
            break;
        }

        i++;
    }
    if (cookie != "") {
        document.cookie = "redirect=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        window.location = "/board/" + cookie;
    }
}

document.getElementById("avatar").src = avatarURL;
document.getElementById("name").innerText = pb.authStore.baseModel.name;

const itemsPerPage = 20;

var boards = await pb.collection("boards").getList(1, itemsPerPage, {
    sort: "-updated",
    expand: "author"
});
/* ===== BOARD LIST RENDERING ===== */

const swiper = new Swiper(".swiper", {
    // Optional parameters
    direction: "horizontal",
    slidesPerView: 2,
    freeMode: true,
    centeredSlides: false,

    keyboard: {
        enabled: true
    },
  
    // If we need pagination
    pagination: {
      el: ".swiper-pagination",
    },
  
    // Navigation arrows
    navigation: {
      nextEl: ".swiper-button-next",
      prevEl: ".swiper-button-prev",
    },
  
    // And if we need scrollbar
    scrollbar: {
      el: ".swiper-scrollbar",
    },
});

const cardTemplate = `
<div class="card swiper-slide is-shadowless">
    <div class="card-image">
        <a href="boardURL">
            <figure class="image is-16by9">
                <img class="boardThumbnail" src="boardPreviewImage" alt="Preview image"/>
            </figure>
        </a>
    </div>
    <div class="card-content">
        <div class="media">
            <div class="media-content">
                <a href="boardURL"><p class="title is-4">boardName</p></a>
                <p class="subtitle is-6">boardAuthor</p>
            </div>
        </div>

        <div class="content">
            Last modified 
            <time>boardModified</time>

            <br><br>

            <button class="button is-outlined is-light deleteBoard" id="boardId">
                Delete board
                <i class="fa-solid fa-trash-can" style="margin-left: 5px;"></i>
            </button>
        </div>
    </div>
</div>
`;

var boardSlides = [];

for (var i = 1; i <= boards.totalPages; i++) {
    if (i > 1) {
        boards = await pb.collection("boards").getList(i, itemsPerPage, {
            sort: "-updated",
            expand: "author"
        });
    }

    boardSlides = [];

    for (let board of boards.items) {

        let template = cardTemplate.replaceAll("boardURL", "/board/" + board.id);

        let preview;

        if (board.preview != "") {
            preview = pb.files.getURL(board, board.preview, {"token": fileToken});
            template = template.replace("boardPreviewImage", preview);
        } else {
            template = template.replace('<img src="boardPreviewImage" alt="Preview image"/>', "");
        }

        template = template.replace("boardName", board.name);
        template = template.replace("boardAuthor", board.expand.author.name);
        template = template.replace("boardModified", board.updated.split(" ")[0]);
        template = template.replace("boardId", board.id);
        if (pb.authStore.baseModel.id != board.expand.author.id) {
            template = template.replace('<button class="button is-outlined is-light deleteBoard" id="' + board.id + '">', '<button style="display: none;">');
        }
        boardSlides = boardSlides.concat(template);
        //boardList.innerHTML += template;
    }
    
    boardSlides.push("<div class=\"card swiper-slide is-shadowless\">");
    boardSlides.push("<div class=\"card swiper-slide is-shadowless\">");
    boardSlides.push("<div class=\"card swiper-slide is-shadowless\">");

    document.getElementById("progressBar").style.display = "none";

    swiper.appendSlide(boardSlides);
}

const slides = Object.assign([], document.getElementById("boardList").children);

/* ===== EVENT HANDLING ===== */

document.getElementById("create").onclick = function() {
    let modal = document.getElementById("createModal");
    modal.classList.add("is-active");
}

document.getElementById("closeCreate").onclick = function() {
    let modal = document.getElementById("createModal");
    modal.classList.remove("is-active");
}

document.getElementById("createBoard").onclick = async function() {
    let name = document.getElementById("newBoardName").value;
    if (name == null || name == "") return;
    if (name.length > 64) name = name.substring(0, 64);

    document.getElementById("createBoard").onclick = null;

    let newBoard = await pb.collection("boards").create({
        name: name,
        author: pb.authStore.baseModel.id
    });

    window.location = "/board/" + newBoard.id;

}

document.getElementById("searchInput").onkeyup = function() {
    const content = document.getElementById("searchInput").value.toLowerCase();

    if (content == "awesome") {
        document.body.style.animationName = "rotateHue";
        document.body.style.animationDuration = "1s";
        document.body.style.animationIterationCount = "infinite";
        document.body.style.animationTimingFunction = "linear";
    }

    swiper.removeAllSlides();

    for (let board of slides) {
        let name = board.children[1].children[0].children[0].children[0].innerText;
        name = name.toLowerCase();

        if (name.indexOf(content) > -1) {
            swiper.appendSlide(board);
        }
    }
}

let deleteBoardButtons = document.getElementsByClassName("deleteBoard");

for (let deleteBoard of deleteBoardButtons) deleteBoard.onclick = async function(event) {
    let answer = confirm("Are you sure you want to delete this board?");
    if (!answer) return;
    await pb.collection("boards").delete(deleteBoard.id);
    window.location.reload();
}

document.getElementById("avatar").onclick = function(event) {
    let dropdown = event.target.parentNode.parentNode.parentNode;
    if (dropdown.classList.contains("is-active")) dropdown.classList.remove("is-active");
    else dropdown.classList.add("is-active");
}