// ==================================
// MEMBER DATA
// ==================================

const memberData = {
    name: "Demo Member",
    email: "demo@example.com",
};


// ==================================
// DISPLAY MEMBER DATA
// ==================================

const memberName = document.querySelector("#member-name");
const memberEmail = document.querySelector("#member-email");

if (memberName && memberEmail) {

    memberName.textContent = memberData.name;
    memberEmail.textContent = memberData.email;

}