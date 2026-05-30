// Node class
class Node {
    constructor(data) {
        this.data = data;
        this.next = null;
    }
}

// Linked List class
class LinkedList {
    constructor() {
        this.head = null;
    }

    // Insert at end
    append(data) {
        const newNode = new Node(data);

        if (!this.head) {
            this.head = newNode;
            return;
        }

        let current = this.head;

        while (current.next) {
            current = current.next;
        }

        current.next = newNode;
    }

    // Insert at beginning
    prepend(data) {
        const newNode = new Node(data);

        newNode.next = this.head;
        this.head = newNode;
    }

    // Delete node by value
    delete(data) {
        if (!this.head) return;

        if (this.head.data === data) {
            this.head = this.head.next;
            return;
        }

        let current = this.head;

        while (current.next && current.next.data !== data) {
            current = current.next;
        }

        if (current.next) {
            current.next = current.next.next;
        }
    }

    // Search value
    search(data) {
        let current = this.head;

        while (current) {
            if (current.data === data) {
                return true;
            }
            current = current.next;
        }

        return false;
    }

    // Print list
    print() {
        let current = this.head;
        let output = "";

        while (current) {
            output += current.data + " → ";
            current = current.next;
        }

        console.log(output + "null");
    }
}

// Usage
const list = new LinkedList();

list.append(10);
list.append(20);
list.append(30);

list.prepend(5);

list.print();
// 5 → 10 → 20 → 30 → null

console.log(list.search(20)); // true

list.delete(20);

list.print();
// 5 → 10 → 30 → null